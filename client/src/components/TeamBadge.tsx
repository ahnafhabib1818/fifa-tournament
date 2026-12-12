import { useEffect, useState } from "react";
import { teamNameIdentityKey } from "../../../shared/tournament";

type BadgeSize = "xs" | "sm" | "md" | "lg";

const crestByTeam: Record<string, string> = {
  realmadrid: "/crests/real-madrid.png",
  barcelona: "/crests/barcelona.png",
  manchestercity: "/crests/manchester-city.png",
  liverpool: "/crests/liverpool.png",
  arsenal: "/crests/arsenal.png",
  chelsea: "/crests/chelsea.png",
  manchesterunited: "/crests/manchester-united.png",
  tottenhamhotspur: "/crests/tottenham.png",
  bayernmunich: "/crests/bayern-munich.png",
  borussiadortmund: "/crests/borussia-dortmund.png",
  intermilan: "/crests/inter-milan.png",
  acmilan: "/crests/ac-milan.png",
  juventus: "/crests/juventus.png",
  napoli: "/crests/napoli.png",
  atleticomadrid: "/crests/atletico-madrid.png",
  bocajuniors: "/crests/boca-juniors.png",
  alhilal: "/crests/al-hilal.png",
  brazil: "/crests/brazil.png",
  argentina: "/crests/argentina.png",
};

function initialsFor(teamName: string) {
  const parts = teamName.trim().split(/\s+/).filter(Boolean);
  const initials = parts.slice(0, 2).map((part) => Array.from(part)[0]).join("");
  return initials.toLocaleUpperCase() || "?";
}

export default function TeamBadge({ teamName, size = "md", className = "" }: {
  teamName: string;
  size?: BadgeSize;
  className?: string;
}) {
  const src = crestByTeam[teamNameIdentityKey(teamName)];
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => setImageFailed(false), [src]);

  return (
    <span className={`team-crest team-crest-${size} ${className}`.trim()} title={teamName} aria-hidden="true">
      {src && !imageFailed
        ? <img src={src} alt="" loading="lazy" decoding="async" onError={() => setImageFailed(true)} />
        : <span className="team-crest-fallback">{initialsFor(teamName)}</span>}
    </span>
  );
}
