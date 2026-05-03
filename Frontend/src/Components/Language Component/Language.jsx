import * as React from "react";
import { styled, alpha } from "@mui/material/styles";
import Button from "@mui/material/Button";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Divider from "@mui/material/Divider";
import LanguageIcon from "@mui/icons-material/Language";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import { useTranslation } from "react-i18next";

const StyledMenu = styled((props) => (
  <Menu
    elevation={0}
    anchorOrigin={{
      vertical: "bottom",
      horizontal: "right",
    }}
    transformOrigin={{
      vertical: "top",
      horizontal: "right",
    }}
    {...props}
  />
))(({ theme }) => ({
  "& .MuiPaper-root": {
    backgroundColor: "#553c31",
    borderRadius: 6,
    marginTop: theme.spacing(1),
    minWidth: 160,
    maxWidth: "90vw",
    color: "rgb(55, 65, 81)",
    boxShadow:
      "rgb(255, 255, 255) 0px 0px 0px 0px, rgba(0, 0, 0, 0.05) 0px 0px 0px 1px, rgba(0, 0, 0, 0.1) 0px 10px 15px -3px, rgba(0, 0, 0, 0.05) 0px 4px 6px -2px",
    "& .MuiMenu-list": {
      padding: "4px 0",
    },
    "& .MuiMenuItem-root": {
      color: "white",
      "&:hover": {
        backgroundColor: "#e46511",
      },
      "& .MuiSvgIcon-root": {
        fontSize: 18,
        color: theme.palette.text.secondary,
        marginRight: theme.spacing(1.5),
      },
      "&:active": {
        backgroundColor: alpha(
          theme.palette.primary.main,
          theme.palette.action.selectedOpacity,
        ),
      },
    },
  },
}));

export default function Language() {
  const [anchorEl, setAnchorEl] = React.useState(null);
  const open = Boolean(anchorEl);

  const { t, i18n } = useTranslation();

  React.useEffect(() => {
    const savedTabLanguage = sessionStorage.getItem("app_language");

    if (savedTabLanguage) {
      i18n.changeLanguage(savedTabLanguage);
      return;
    }

    i18n.changeLanguage("en");
    sessionStorage.setItem("app_language", "en");
  }, [i18n]);

  const languages = [
    { code: "en", label: t("english") },
    { code: "tr", label: t("turkish") },
    { code: "ar", label: t("arabic") },
  ];

  const handleClick = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const changeLanguage = (lang) => {
    i18n.changeLanguage(lang);

    sessionStorage.setItem("app_language", lang);

    localStorage.removeItem("app_language");

    handleClose();
  };

  return (
    <>
      <Button
        onClick={handleClick}
        endIcon={<KeyboardArrowDownIcon />}
        sx={{
          backgroundColor: "#dcad70",
          color: "#fff",
          fontSize: { xs: "13px", sm: "14px" },
          padding: { xs: "8px 16px", sm: "10px 25px" },
          borderRadius: "10px",
          textTransform: "none",
          fontWeight: 500,
          "&:hover": {
            backgroundColor: "#e46511",
          },
          width: { xs: "auto", sm: "160px" },
          minWidth: { xs: "130px", sm: "160px" },
          letterSpacing: "0.5px",
          whiteSpace: "nowrap",
        }}
      >
        <LanguageIcon sx={{ marginRight: "8px" }} />
        {t("languages")}
      </Button>

      <StyledMenu anchorEl={anchorEl} open={open} onClose={handleClose}>
        {languages.map((lang, index) => [
          <MenuItem key={lang.code} onClick={() => changeLanguage(lang.code)}>
            {lang.label}
          </MenuItem>,

          index < languages.length - 1 && (
            <Divider key={`divider-${lang.code}`} sx={{ my: 0.5 }} />
          ),
        ])}
      </StyledMenu>
    </>
  );
}
