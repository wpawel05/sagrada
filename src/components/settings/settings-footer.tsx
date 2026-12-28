import { Trans } from "react-i18next";

const originalAuthorName = "Mikołaj Rozwadowski";
const originalAuthorUrl = "https://mrozwadowski.com";
const originalProjectName = "hejmsdz/sagrada";
const originalProjectUrl = "https://github.com/hejmsdz/sagrada";

const linkProps = {
  target: "_blank",
  rel: "noopener noreferrer",
  className: "text-primary underline hover:no-underline",
};

export function SettingsFooter() {
  return (
    <p className="text-sm text-muted-foreground">
      <Trans
        ns="settings"
        i18nKey="basedOn"
        values={{ project: originalProjectName, name: originalAuthorName }}
      >
        ...
        <a href={originalProjectUrl} {...linkProps}>
          ...
        </a>
        ...
        <a href={originalAuthorUrl} {...linkProps}>
          ...
        </a>
        ...
      </Trans>
    </p>
  );
}
