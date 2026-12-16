import { describe, expect, it } from "vitest";
import {
  canonicalizeTeamName,
  computeDangerousTeams,
  computeArchiveTeamStats,
  computeStandings,
  createTournamentState,
  generateDoubleRoundRobinFixtures,
  generateKnockoutFixtures,
  generateRoundRobinFixtures,
  getTournamentChampion,
  recordMatchScore,
  selectQualifiers,
  type Team,
} from "./tournament";

const teams = (count: number): Team[] =>
  Array.from({ length: count }, (_, index) => ({ id: `team-${index + 1}`, name: `Team ${index + 1}` }));

const playedPairs = (teamList: Team[], fixtures: ReturnType<typeof generateRoundRobinFixtures>) => {
  const pairs = fixtures
    .filter((fixture) => fixture.homeTeamId && fixture.awayTeamId)
    .map((fixture) => [fixture.homeTeamId!, fixture.awayTeamId!].sort().join("|"));
  const expected = new Set<string>();
  for (let left = 0; left < teamList.length; left += 1) {
    for (let right = left + 1; right < teamList.length; right += 1) {
      expected.add([teamList[left].id, teamList[right].id].sort().join("|"));
    }
  }
  expect(pairs).toHaveLength(expected.size);
  expect(new Set(pairs)).toEqual(expected);
};

describe("team-name aliases", () => {
  it("canonicalizes the approved historical aliases", () => {
    expect(canonicalizeTeamName(" Barcelona(Md. Hafizul Islam) ")).toBe("Barcelona");
    expect(canonicalizeTeamName("realmadrid 1")).toBe("Real Madrid");
    expect(canonicalizeTeamName("Real Madrid 2")).toBe("Real Madrid");
    expect(canonicalizeTeamName("Real Madrid (Tanvir Alif)")).toBe("Real Madrid");
    expect(canonicalizeTeamName("Bayern Munich(Eftekharul Islam)")).toBe("Bayern Munich");
    expect(canonicalizeTeamName("Beyern Munich (Eftekharul Islam)")).toBe("Bayern Munich");
    expect(canonicalizeTeamName("Paris Saint-Germain( Ahnaf Habib)")).toBe("Liverpool");
    expect(canonicalizeTeamName("Paris Saint Giant")).toBe("Liverpool");
  });

  it("stores a new team using its canonical name and rejects duplicate aliases", () => {
    const state = createTournamentState([
      { id: "team-1", name: "Paris Saint-Germain" },
      { id: "team-2", name: "Arsenal" },
    ], { type: "direct-knockout" });
    expect(state.teams[0].name).toBe("Liverpool");

    expect(() => createTournamentState([
      { id: "team-1", name: "Real Madrid" },
      { id: "team-2", name: "Real Madrid 2" },
    ], { type: "direct-knockout" })).toThrow(/Duplicate team name/);

    expect(() => createTournamentState([
      { id: "team-1", name: "Bayern Munich" },
      { id: "team-2", name: "Bayern Munich(Eftekharul Islam)" },
    ], { type: "direct-knockout" })).toThrow(/Duplicate team name/);
    expect(() => createTournamentState([
      { id: "team-1", name: "Real Madrid" },
      { id: "team-2", name: "Real Madrid (Tanvir Alif)" },
    ], { type: "direct-knockout" })).toThrow(/Duplicate team name/);
  });
});

describe("round-robin fixtures", () => {
  it("schedules each pair exactly once for an even field", () => {
    const field = teams(6);
    const fixtures = generateRoundRobinFixtures(field);
    expect(fixtures).toHaveLength(15);
    expect(fixtures.every((fixture) => fixture.status !== "bye")).toBe(true);
    playedPairs(field, fixtures);
  });

  it("schedules each pair once and one explicit bye per round for an odd field", () => {
    const field = teams(5);
    const fixtures = generateRoundRobinFixtures(field);
    expect(fixtures.filter((fixture) => fixture.status === "bye")).toHaveLength(5);
    expect(new Set(fixtures.map((fixture) => fixture.round))).toHaveProperty("size", 5);
    playedPairs(field, fixtures);
  });
});

describe("current danger detector", () => {
  it("ranks a high-scoring unbeaten team and explains the signals", () => {
    let state = createTournamentState(teams(4), { type: "league", progression: { type: "none" } });
    for (const fixture of state.fixtures) {
      const teamOneInvolved = fixture.homeTeamId === "team-1" || fixture.awayTeamId === "team-1";
      state = recordMatchScore(state, fixture.id, teamOneInvolved && fixture.homeTeamId === "team-1" ? 4 : 0, teamOneInvolved && fixture.awayTeamId === "team-1" ? 4 : 1);
    }
    const [top] = computeDangerousTeams(state);
    expect(top.teamId).toBe("team-1");
    expect(top.wins).toBe(3);
    expect(top.goalsFor).toBe(12);
    expect(top.winStreak).toBe(3);
    expect(top.score).toBeGreaterThan(65);
    expect(top.reasons.join(" ")).toMatch(/win rate|goals per match|win streak/);
  });
});

describe("tournament setup and standings", () => {
  it("balances the user-selected number of groups without inferring a format", () => {
    const state = createTournamentState(teams(10), { type: "groups", groupCount: 3, qualifiersPerGroup: 2 });
    expect(state.format).toEqual({ type: "groups", groupCount: 3, qualifiersPerGroup: 2 });
    expect(state.groups.map((group) => group.teamIds.length)).toEqual([4, 3, 3]);
    expect(state.groups.map((group) => group.teamIds).flat()).toHaveLength(10);

    const direct = createTournamentState(teams(10), { type: "direct-knockout" });
    expect(direct.format.type).toBe("direct-knockout");
    expect(direct.groups).toHaveLength(0);
  });

  it("computes W/D/L, goals, goal difference, points, and selected qualifiers", () => {
    const field = teams(4);
    let state = createTournamentState(field, {
      type: "league",
      progression: { type: "top-2-final" },
    });
    const results: Record<string, [number, number]> = {
      "team-1|team-2": [2, 0],
      "team-1|team-3": [1, 1],
      "team-1|team-4": [0, 1],
      "team-2|team-3": [1, 0],
      "team-2|team-4": [2, 2],
      "team-3|team-4": [0, 3],
    };
    const played = state.fixtures.filter((fixture) => fixture.stage === "league");
    for (const fixture of played) {
      const pair = [fixture.homeTeamId!, fixture.awayTeamId!].sort().join("|");
      const [lowerIdScore, higherIdScore] = results[pair];
      const scores = fixture.homeTeamId === pair.split("|")[0]
        ? [lowerIdScore, higherIdScore]
        : [higherIdScore, lowerIdScore];
      state = recordMatchScore(state, fixture.id, scores[0], scores[1]);
    }

    const standings = computeStandings(state.teams, state.fixtures, { stage: "league" });
    expect(standings.map(({ teamId }) => teamId)).toEqual(["team-4", "team-1", "team-2", "team-3"]);
    expect(standings[0]).toMatchObject({ played: 3, wins: 2, draws: 1, losses: 0, goalsFor: 6, goalsAgainst: 2, goalDifference: 4, points: 7 });
    expect(standings[1]).toMatchObject({ played: 3, wins: 1, draws: 1, losses: 1, goalsFor: 3, goalsAgainst: 2, goalDifference: 1, points: 4 });
    expect(selectQualifiers(state).map((team) => team.id)).toEqual(["team-4", "team-1"]);
  });
});

describe("knockout fixtures and scores", () => {
  it("gives a five-team initial bracket three advancing byes", () => {
    const fixtures = generateKnockoutFixtures(teams(5));
    expect(fixtures).toHaveLength(4);
    expect(fixtures.filter((fixture) => fixture.status === "bye")).toHaveLength(3);
    expect(fixtures.filter((fixture) => fixture.byeTeamId).map((fixture) => fixture.byeTeamId)).toEqual([
      "team-1", "team-2", "team-3",
    ]);
    expect(fixtures.filter((fixture) => fixture.status === "scheduled")).toHaveLength(1);
  });

  it("only resolves a regulation draw when unequal penalty scores are supplied", () => {
    const state = createTournamentState(teams(2), { type: "direct-knockout" });
    const fixtureId = state.fixtures[0].id;
    const unresolved = recordMatchScore(state, fixtureId, 1, 1);
    expect(unresolved.fixtures[0].winnerTeamId).toBeUndefined();
    const resolved = recordMatchScore(unresolved, fixtureId, 1, 1, { home: 4, away: 3 });
    expect(resolved.fixtures[0]).toMatchObject({ winnerTeamId: "team-1", homePenaltyScore: 4, awayPenaltyScore: 3 });
    expect(state.fixtures[0].homeScore).toBeNull();
  });
});

describe("head-to-head tie-break", () => {
  it("uses the direct result when points, goal difference, and goals scored are tied", () => {
    const field = teams(4);
    let state = createTournamentState(field, { type: "league", progression: { type: "none" } });
    const results: Record<string, [number, number]> = {
      "team-1|team-2": [1, 0],
      "team-1|team-3": [0, 1],
      "team-1|team-4": [1, 0],
      "team-2|team-3": [1, 0],
      "team-2|team-4": [1, 0],
      "team-3|team-4": [0, 0],
    };
    for (const fixture of state.fixtures) {
      const pair = [fixture.homeTeamId!, fixture.awayTeamId!].sort().join("|");
      const [left, right] = results[pair];
      const [homeScore, awayScore] = fixture.homeTeamId === pair.split("|")[0] ? [left, right] : [right, left];
      state = recordMatchScore(state, fixture.id, homeScore, awayScore);
    }
    const standings = computeStandings(state.teams, state.fixtures, { stage: "league" });
    expect(standings.slice(0, 2).map((row) => row.teamId)).toEqual(["team-1", "team-2"]);
    expect(standings[0]).toMatchObject({ points: 6, goalDifference: 1, goalsFor: 2 });
    expect(standings[1]).toMatchObject({ points: 6, goalDifference: 1, goalsFor: 2 });
  });
});

describe("Champions League and archive statistics", () => {
  it("schedules every league fixture twice with home and away reversed", () => {
    const field = teams(4);
    const fixtures = generateDoubleRoundRobinFixtures(field);
    expect(fixtures).toHaveLength(12);
    expect(fixtures.filter((fixture) => fixture.leg === 1)).toHaveLength(6);
    expect(fixtures.filter((fixture) => fixture.leg === 2)).toHaveLength(6);
    for (const first of fixtures.filter((fixture) => fixture.leg === 1 && fixture.status !== "bye")) {
      const second = fixtures.find((fixture) => fixture.id === `${first.id}-leg2`);
      expect(second).toMatchObject({
        leg: 2,
        homeTeamId: first.awayTeamId,
        awayTeamId: first.homeTeamId,
        homeScore: null,
        awayScore: null,
      });
    }
  });

  it("qualifies four teams from the aggregate table after both legs", () => {
    const field = teams(4);
    let state = createTournamentState(field, { type: "champions-league" });
    expect(state.fixtures).toHaveLength(12);
    for (const fixture of state.fixtures) {
      const homeFavored = fixture.homeTeamId === "team-1";
      const awayFavored = fixture.awayTeamId === "team-1";
      state = recordMatchScore(state, fixture.id, homeFavored ? 2 : 0, awayFavored ? 2 : 0);
    }
    const qualifiers = selectQualifiers(state);
    expect(qualifiers).toHaveLength(4);
    expect(qualifiers[0].id).toBe("team-1");
    const semifinals = generateKnockoutFixtures(qualifiers);
    expect(semifinals.map((fixture) => [fixture.homeTeamId, fixture.awayTeamId])).toEqual([
      ["team-1", "team-4"], ["team-2", "team-3"],
    ]);
    state = { ...state, fixtures: [...state.fixtures, ...semifinals] };
    for (const fixture of semifinals) state = recordMatchScore(state, fixture.id, 1, 0);
    const finalists = semifinals.map((fixture) => state.teams.find((team) => team.id === state.fixtures.find((item) => item.id === fixture.id)?.winnerTeamId)!).filter(Boolean);
    const finalFixture = generateKnockoutFixtures(finalists).map((fixture) => ({ ...fixture, round: 2, id: "knockout-r2-m1" }))[0];
    state = { ...state, fixtures: [...state.fixtures, finalFixture] };
    state = recordMatchScore(state, finalFixture.id, 2, 0);
    expect(getTournamentChampion(state)?.id).toBe("team-1");
  });

  it("counts a legacy table-only champion and excludes penalty shootout goals", () => {
    const legacyLeague = createTournamentState(teams(3), {
      type: "league",
      progression: { type: "none" },
    });
    let completedLeague = legacyLeague;
    for (const fixture of completedLeague.fixtures) {
      expect(fixture.leg).toBeUndefined();
      completedLeague = recordMatchScore(completedLeague, fixture.id,
        fixture.homeTeamId === "team-1" ? 2 : 0,
        fixture.awayTeamId === "team-1" ? 2 : 0);
    }
    expect(getTournamentChampion(completedLeague)?.id).toBe("team-1");

    let final = createTournamentState(teams(2), { type: "direct-knockout" });
    final = recordMatchScore(final, final.fixtures[0].id, 1, 1, { home: 5, away: 4 });
    expect(getTournamentChampion(final)?.id).toBe("team-1");
    const stats = computeArchiveTeamStats([completedLeague, final]);
    expect(stats.find((row) => row.teamName === "Team 1")).toMatchObject({
      appearances: 2,
      championships: 2,
      goalsFor: 5,
      played: 3,
    });
  });
});
