import { Moon, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";

import { useTheme } from "../../hooks/useTheme";
import { Button } from "../ui/Button";

const ThemeToggle: React.FC = () => {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();

  const label =
    theme === "dark"
      ? t("header.actions.lightTheme", "Switch to the light theme")
      : t("header.actions.darkTheme", "Switch to the dark theme");

  return (
    <Button
      variant="outline"
      size="icon"
      aria-label={label}
      title={label}
      onClick={toggleTheme}
    >
      {theme === "dark" ? <Sun /> : <Moon />}
    </Button>
  );
};

export default ThemeToggle;
