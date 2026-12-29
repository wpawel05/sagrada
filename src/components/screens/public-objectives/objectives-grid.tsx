import publicObjectives, {
  publicObjectiveNames,
  type PublicObjectiveName,
} from "@/game/public-objectives";
import { useTranslation } from "react-i18next";
import { PublicObjectiveItem } from "./public-objective-item";

export function ObjectivesGrid({
  selected,
  onToggle,
}: {
  selected: PublicObjectiveName[];
  onToggle: (name: PublicObjectiveName, isSelected: boolean) => void;
}) {
  const { t } = useTranslation();

  return (
    <div
      className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 mb-4"
      role="group"
    >
      {publicObjectiveNames.map((name) => (
        <PublicObjectiveItem
          key={name}
          name={t(`${name}.name`, { ns: "publicObjectives" })}
          description={t(`${name}.description`, { ns: "publicObjectives" })}
          illustration={publicObjectives[name].illustration}
          checked={selected.includes(name)}
          onChange={(isSelected) => onToggle(name, isSelected)}
        />
      ))}
    </div>
  );
}
