import * as React from "react";
import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Toolbar from "@mui/material/Toolbar";
import Container from "@mui/material/Container";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import Switch from "@mui/material/Switch";
import FormControlLabel from "@mui/material/FormControlLabel";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Divider from "@mui/material/Divider";
import Drawer from "@mui/material/Drawer";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemAvatar from "@mui/material/ListItemAvatar";
import ListItemText from "@mui/material/ListItemText";
import Avatar from "@mui/material/Avatar";
import IconButton from "@mui/material/IconButton";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import SettingsIcon from "@mui/icons-material/Settings";
import ReplayIcon from "@mui/icons-material/Replay";
import CloseIcon from "@mui/icons-material/Close";
import PersonRemoveIcon from "@mui/icons-material/PersonRemove";
import LogoutIcon from "@mui/icons-material/Logout";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import { useTranslation } from "react-i18next";

function GamePageHeader({
  rolesChosen,
  onRestartGame,
  players = [],
  language,
  onLanguageChange,
  timerEnabled,
  timerValue,
  onTimerEnabledChange,
  onTimerValueChange,
  onStartTimer,
  onResetTimer,
  isTimerRunning = false,
  canStartTimer = false,
  canResetTimer = false,
  canEditTimerSettings = false,
  onResetTeams,
  onRandomizeTeams,
  onKickPlayer,
  myPlayerId,
  isHost = false,
  onLeaveRoom,
  canEditCardLanguage = true,
}) {
  const [openSettings, setOpenSettings] = React.useState(false);
  const [openPlayers, setOpenPlayers] = React.useState(false);
  const [confirmDialog, setConfirmDialog] = React.useState(null);
  const { t, i18n } = useTranslation();

  const languages = [
    { code: "en", label: t("english") },
    { code: "ar", label: t("arabic") },
    { code: "tr", label: t("turkish") },
  ];

  const timerOptions = [30, 60, 90, 120];
  const [draftTimerEnabled, setDraftTimerEnabled] =
    React.useState(timerEnabled);
  const [draftTimerValue, setDraftTimerValue] = React.useState(timerValue);
  const [copied, setCopied] = React.useState(false);
  const [draftLanguage, setDraftLanguage] = React.useState(language);
  const [copyError, setCopyError] = React.useState("");
  const [pendingTeamAction, setPendingTeamAction] = React.useState(null);

  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const roomUrl = typeof window !== "undefined" ? window.location.href : "";
  const isArabic = i18n.language?.startsWith("ar");

  React.useEffect(() => {
    setDraftTimerEnabled(timerEnabled);
  }, [timerEnabled]);
  React.useEffect(() => {
    setDraftTimerValue(timerValue);
  }, [timerValue]);
  React.useEffect(() => {
    setDraftLanguage(language);
  }, [language]);

  const handleSaveSettings = () => {
    if (canEditCardLanguage) {
      onLanguageChange(draftLanguage);
    }

    if (canEditTimerSettings) {
      onTimerEnabledChange(draftTimerEnabled);
      onTimerValueChange(draftTimerValue);
    }

    if (pendingTeamAction === "reset") {
      onResetTeams?.();
    } else if (pendingTeamAction === "randomize") {
      onRandomizeTeams?.();
    }

    setPendingTeamAction(null);
    setOpenSettings(false);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(roomUrl);
      setCopied(true);
      setCopyError("");
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error("Copy failed:", error);
      setCopyError(t("failedToCopy"));
    }
  };

  const closeConfirmDialog = () => {
    setConfirmDialog(null);
  };

  const openConfirmDialog = ({
    type,
    icon,
    title,
    message,
    warning,
    confirmText,
    confirmColor = "#8d2726",
    onConfirm,
  }) => {
    setConfirmDialog({
      type,
      icon,
      title,
      message,
      warning,
      confirmText,
      confirmColor,
      onConfirm,
    });
  };

  const handleConfirmAction = () => {
    if (!confirmDialog?.onConfirm) return;

    confirmDialog.onConfirm();
    closeConfirmDialog();
  };

  const handleKick = (player) => {
    openConfirmDialog({
      type: "kick",
      icon: <PersonRemoveIcon sx={{ fontSize: 34 }} />,
      title: t("kickPlayerQuestion"),
      message: t("kickPlayerMessage", {
        name: player.nickname || t("thisPlayer"),
      }),
      warning: t("kickPlayerWarning"),
      confirmText: t("kickPlayer"),
      confirmColor: "#8d2726",
      onConfirm: () => onKickPlayer?.(player.id),
    });
  };

  const handleRestartClick = () => {
    openConfirmDialog({
      type: "restart",
      icon: <ReplayIcon sx={{ fontSize: 34 }} />,
      title: t("restartGameQuestion"),
      message: t("restartGameMessage"),
      warning: t("restartGameWarning"),
      confirmText: t("restartGame"),
      confirmColor: "#96774f",
      onConfirm: () => {
        onRestartGame?.();
      },
    });
  };

  const handleLeaveClick = () => {
    openConfirmDialog({
      type: "leave",
      icon: <LogoutIcon sx={{ fontSize: 34 }} />,
      title: t("leaveRoomQuestion"),
      message: t("leaveRoomMessage"),
      warning: t("leaveRoomWarning"),
      confirmText: t("leaveRoom"),
      confirmColor: "#8d2726",
      onConfirm: () => onLeaveRoom?.(),
    });
  };

  return (
    <>
      <AppBar
        position="absolute"
        elevation={0}
        sx={{
          background: "transparent",
          boxShadow: "none",
          borderBottom: "none",
        }}
      >
        <Container maxWidth="xl">
          <Toolbar
            disableGutters
            sx={{
              minHeight: { xs: "64px", sm: "72px" },
              display: "flex",
              justifyContent: "flex-end",
              px: { xs: 1, sm: 0 },
            }}
          >
            <Box
              sx={{
                display: "flex",
                gap: { xs: 1, sm: 1.5 },
                alignItems: "center",
                flexWrap: "wrap",
                justifyContent: "flex-end",
                width: "100%",
              }}
            >
              {rolesChosen && canStartTimer && (
                <Button
                  variant="contained"
                  onClick={onStartTimer}
                  size={isMobile ? "small" : "medium"}
                  sx={{
                    color: "white",
                    textTransform: "none",
                    borderRadius: "12px",
                    px: { xs: 1.5, sm: 2 },
                    py: { xs: 0.8, sm: 1 },
                    fontSize: { xs: "0.82rem", sm: "0.95rem" },
                    backgroundColor: "#ac8b5e",
                    "&:hover": { backgroundColor: "#96774f" },
                    "&.Mui-disabled": {
                      color: "rgba(255,255,255,0.62)",
                      backgroundColor: "rgba(172,139,94,0.44)",
                    },
                  }}
                >
                  {t("startTimer")}
                </Button>
              )}

              {rolesChosen && canResetTimer && (
                <Button
                  variant="outlined"
                  onClick={onResetTimer}
                  size={isMobile ? "small" : "medium"}
                  sx={{
                    color: "white",
                    borderColor: "rgba(255,255,255,0.22)",
                    textTransform: "none",
                    borderRadius: "12px",
                    px: { xs: 1.5, sm: 2 },
                    py: { xs: 0.8, sm: 1 },
                    fontSize: { xs: "0.82rem", sm: "0.95rem" },
                    backgroundColor: "#ac8b5e",
                    "&:hover": {
                      backgroundColor: "#96774f",
                      borderColor: "rgba(255,255,255,0.22)",
                    },
                    "&.Mui-disabled": {
                      color: "rgba(255,255,255,0.62)",
                      borderColor: "rgba(255,255,255,0.12)",
                      backgroundColor: "rgba(172,139,94,0.44)",
                    },
                  }}
                >
                  {t("resetTimer")}
                </Button>
              )}

              <Button
                onClick={() => setOpenPlayers(true)}
                size={isMobile ? "small" : "medium"}
                sx={{
                  color: "white",
                  textTransform: "none",
                  fontWeight: 600,
                  borderRadius: "12px",
                  px: { xs: 1.5, sm: 2 },
                  py: { xs: 0.8, sm: 1 },
                  backgroundColor: "#ac8b5e",
                  fontSize: { xs: "0.82rem", sm: "0.95rem" },
                  "&:hover": { backgroundColor: "#ac8b5e" },
                }}
              >
                {t("players")}
              </Button>

              {isHost && rolesChosen && (
                <Button
                  variant="outlined"
                  startIcon={<ReplayIcon />}
                  onClick={handleRestartClick}
                  size={isMobile ? "small" : "medium"}
                  sx={{
                    color: "white",
                    borderColor: "rgba(255,255,255,0.22)",
                    textTransform: "none",
                    borderRadius: "12px",
                    px: { xs: 1.5, sm: 2 },
                    py: { xs: 0.8, sm: 1 },
                    fontSize: { xs: "0.82rem", sm: "0.95rem" },
                    backgroundColor: "#ac8b5e",
                    "&:hover": {
                      backgroundColor: "#96774f",
                      borderColor: "rgba(255,255,255,0.22)",
                    },
                  }}
                >
                  {t("restart")}
                </Button>
              )}
              <Button
                variant="contained"
                onClick={handleLeaveClick}
                size={isMobile ? "small" : "medium"}
                sx={{
                  color: "white",
                  textTransform: "none",
                  borderRadius: "12px",
                  px: { xs: 1.5, sm: 2 },
                  py: { xs: 0.8, sm: 1 },
                  fontWeight: 700,
                  fontSize: { xs: "0.82rem", sm: "0.95rem" },
                  backgroundColor: "#8d2726",
                  "&:hover": {
                    backgroundColor: "#b5503c",
                  },
                }}
              >
                {t("leaveRoom")}
              </Button>
              <Button
                variant="contained"
                startIcon={!isMobile ? <SettingsIcon /> : null}
                onClick={() => setOpenSettings(true)}
                size={isMobile ? "small" : "medium"}
                sx={{
                  textTransform: "none",
                  borderRadius: "12px",
                  px: { xs: 1.5, sm: 2 },
                  py: { xs: 0.8, sm: 1 },
                  fontWeight: 700,
                  fontSize: { xs: "0.82rem", sm: "0.95rem" },
                  backgroundColor: "#206444",
                  "&:hover": { backgroundColor: "#358a4e" },
                  boxShadow: "0 8px 22px rgba(29,78,216,0.35)",
                }}
              >
                {t("settings")}
              </Button>
            </Box>
          </Toolbar>
        </Container>
      </AppBar>

      <Drawer
        anchor="right"
        open={openPlayers}
        onClose={() => setOpenPlayers(false)}
        PaperProps={{
          sx: {
            width: { xs: "100%", sm: 340, md: 360 },
            maxWidth: "100vw",
            borderTopLeftRadius: { xs: 0, sm: "22px" },
            borderBottomLeftRadius: { xs: 0, sm: "22px" },
            p: { xs: 1.5, sm: 2 },
            background: "rgba(255, 244, 226, 0.9)",
            backdropFilter: "blur(16px)",
            border: "1px solid rgba(180, 140, 90, 0.3)",
            boxShadow: "0 20px 40px rgba(0,0,0,0.25)",
            color: "#5b3a1e",
            textAlign: isArabic ? "right" : "left",
          },
        }}
      >
        <Box
          display="flex"
          justifyContent="space-between"
          alignItems="center"
          mb={2}
        >
          <Typography
            variant="h6"
            sx={{ fontWeight: 700, fontSize: { xs: "1rem", sm: "1.25rem" } }}
          >
            {t("players")}
          </Typography>
          <IconButton onClick={() => setOpenPlayers(false)}>
            <CloseIcon sx={{ color: "#5b3a1e" }} />
          </IconButton>
        </Box>

        <List sx={{ p: 0 }}>
          {players.map((player) => {
            const isMe = String(player.id) === String(myPlayerId);
            const canKick = isHost && !isMe;

            return (
              <ListItem
                key={player.id}
                sx={{
                  mb: 1,
                  borderRadius: "14px",
                  background: isMe
                    ? "rgba(255, 215, 0, 0.25)"
                    : "rgba(255, 255, 255, 0.6)",
                  border: isMe
                    ? "2px solid gold"
                    : "1px solid rgba(180, 140, 90, 0.25)",
                  backdropFilter: "blur(6px)",
                  alignItems: "center",
                  px: { xs: 1, sm: 1.5 },
                  py: 1.2,
                  gap: 1,
                }}
                secondaryAction={
                  canKick ? (
                    <Tooltip title={t("kickPlayer")}>
                      <IconButton
                        edge="end"
                        onClick={() => handleKick(player)}
                        sx={{
                          color: "#c0392b",
                          "&:hover": { background: "rgba(192,57,43,0.1)" },
                        }}
                      >
                        <PersonRemoveIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  ) : null
                }
              >
                <ListItemAvatar sx={{ minWidth: { xs: 44, sm: 56 } }}>
                  <Avatar
                    sx={{
                      width: { xs: 36, sm: 40 },
                      height: { xs: 36, sm: 40 },
                      background: "linear-gradient(135deg, #c89b63, #8b5a2b)",
                      color: "white",
                    }}
                  >
                    {player.nickname?.[0] || "?"}
                  </Avatar>
                </ListItemAvatar>

                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <ListItemText
                    primary={
                      <>
                        {player.nickname || t("unknown")}{" "}
                        {isMe && t("youInParentheses")} {player.isHost && "👑"}
                      </>
                    }
                    secondary={
                      player.team && player.role
                        ? `${t(player.team)} • ${t(player.role)}`
                        : t("waitingForTeamAndRole")
                    }
                  />
                </Box>
              </ListItem>
            );
          })}
        </List>
      </Drawer>

      <Dialog
        open={openSettings}
        dir={isArabic ? "rtl" : "ltr"}
        onClose={() => {
          setDraftLanguage(language);
          setPendingTeamAction(null);
          setOpenSettings(false);
        }}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: "24px",
            overflow: "hidden",
            background:
              "linear-gradient(180deg, rgba(255,245,229,0.98) 0%, rgba(248,235,211,0.98) 100%)",
            border: "1px solid rgba(139, 90, 43, 0.22)",
            boxShadow: "0 24px 60px rgba(48, 28, 10, 0.35)",
            color: "#5b3a1e",
          },
        }}
      >
        <DialogTitle
          sx={{
            pb: 3,
            pt: 2.8,
            px: 3,
            fontWeight: 800,
            fontSize: "1.2rem",
            color: "#5b3a1e",
            background:
              "linear-gradient(180deg, rgba(206,171,124,0.30) 0%, rgba(206,171,124,0.08) 100%)",
            borderBottom: "1px solid rgba(139, 90, 43, 0.12)",
          }}
        >
          {t("gameSettings")}
        </DialogTitle>

        <DialogContent sx={{ px: 3, pt: 3.5, pb: 2.5 }}>
          <Stack spacing={3} sx={{ mt: 1 }}>
            <Box sx={{ mt: 3 }}>
              <Typography
                sx={{
                  mb: 1,
                  ml: isArabic ? 0 : 0.5,
                  mr: isArabic ? 0.5 : 0,
                  color: "#7a5331",
                  fontWeight: 800,
                  fontSize: { xs: "0.95rem", sm: "1rem" },
                }}
              >
                {t("cardWordsLanguage")}
              </Typography>

              <FormControl
                fullWidth
                sx={{
                  "& .MuiOutlinedInput-root": {
                    borderRadius: "16px",
                    backgroundColor: "rgba(255,255,255,0.65)",
                    "& fieldset": {
                      borderColor: "rgba(139, 90, 43, 0.22)",
                    },
                    "&:hover fieldset": {
                      borderColor: "#b07a46",
                    },
                    "&.Mui-focused fieldset": {
                      borderColor: "#8b5a2b",
                      borderWidth: "2px",
                    },
                  },
                }}
              >
                <Select
                  value={draftLanguage}
                  onChange={(e) => {
                    if (canEditCardLanguage) {
                      setDraftLanguage(e.target.value);
                    }
                  }}
                  displayEmpty
                  disabled={!canEditCardLanguage}
                >
                  {languages.map((lang) => (
                    <MenuItem key={lang.code} value={lang.code}>
                      {lang.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              {!canEditCardLanguage && (
                <Typography
                  sx={{
                    mt: 1,
                    ml: isArabic ? 0 : 0.5,
                    mr: isArabic ? 0.5 : 0,
                    color: "#8a6041",
                    fontSize: "12px",
                    fontWeight: 700,
                  }}
                >
                  {t("cardLanguageHostOnly")}
                </Typography>
              )}
            </Box>

            {canEditTimerSettings && (
              <Box
                sx={{
                  p: 2,
                  borderRadius: "18px",
                  background: "rgba(255,255,255,0.45)",
                  border: "1px solid rgba(139, 90, 43, 0.14)",
                }}
              >
                <FormControlLabel
                  sx={{
                    m: 0,
                    justifyContent: "space-between",
                    width: "100%",
                    "& .MuiFormControlLabel-label": {
                      color: "#5b3a1e",
                      fontWeight: 700,
                    },
                  }}
                  control={
                    <Switch
                      checked={draftTimerEnabled}
                      onChange={(e) => setDraftTimerEnabled(e.target.checked)}
                      sx={{
                        "& .MuiSwitch-switchBase.Mui-checked": {
                          color: "#2e6f40",
                        },
                        "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track":
                          { backgroundColor: "#2e6f40" },
                      }}
                    />
                  }
                  label={t("enableTimer")}
                />

                {draftTimerEnabled && (
                  <FormControl
                    fullWidth
                    sx={{
                      mt: 2,
                      "& .MuiInputLabel-root": {
                        color: "#7a5331",
                        fontWeight: 600,
                      },
                      "& .MuiOutlinedInput-root": {
                        borderRadius: "16px",
                        backgroundColor: "rgba(255,255,255,0.75)",
                        "& fieldset": {
                          borderColor: "rgba(139, 90, 43, 0.22)",
                        },
                        "&:hover fieldset": { borderColor: "#b07a46" },
                        "&.Mui-focused fieldset": {
                          borderColor: "#8b5a2b",
                          borderWidth: "2px",
                        },
                      },
                    }}
                  >
                    <InputLabel id="timer-label">
                      {t("timerDuration")}
                    </InputLabel>
                    <Select
                      labelId="timer-label"
                      label={t("timerDuration")}
                      value={draftTimerValue}
                      onChange={(e) =>
                        setDraftTimerValue(Number(e.target.value))
                      }
                    >
                      {timerOptions.map((time) => (
                        <MenuItem key={time} value={time}>
                          {t(`${time}Seconds`)}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                )}
              </Box>
            )}

            {isHost && (
              <>
                <Divider sx={{ borderColor: "rgba(139, 90, 43, 0.16)", my: 1 }} />

                <Box
                  sx={{
                    p: 2,
                    mt: 1,
                    borderRadius: "18px",
                    background: "rgba(255,255,255,0.45)",
                    border: "1px solid rgba(139, 90, 43, 0.14)",
                  }}
                >
                  <Typography
                    sx={{ mb: 2.2, fontWeight: 800, color: "#5b3a1e" }}
                  >
                    {t("teamActions")}
                  </Typography>

                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    spacing={0}
                    sx={{ gap: { xs: 1.4, sm: 2 } }}
                  >
                    <Button
                      variant="contained"
                      onClick={() => setPendingTeamAction("reset")}
                      disabled={isTimerRunning}
                      fullWidth
                      sx={{
                        flex: 1,
                        textTransform: "none",
                        borderRadius: "14px",
                        fontWeight: 700,
                        py: 1,
                        color: "white",
                        background:
                          pendingTeamAction === "reset"
                            ? "linear-gradient(135deg, #8b5a2b, #5b3a1e)"
                            : "linear-gradient(135deg, #c89b63, #8b5a2b)",
                        boxShadow: "0 10px 24px rgba(139,90,43,0.22)",
                      }}
                    >
                      {t("resetTeams")}
                    </Button>

                    <Button
                      variant="contained"
                      onClick={() => setPendingTeamAction("randomize")}
                      disabled={isTimerRunning}
                      fullWidth
                      sx={{
                        flex: 1,
                        textTransform: "none",
                        borderRadius: "14px",
                        fontWeight: 700,
                        py: 1,
                        color: "white",
                        background:
                          pendingTeamAction === "randomize"
                            ? "linear-gradient(135deg, #2e6f40, #17511e)"
                            : "linear-gradient(135deg, #c89b63, #8b5a2b)",
                        boxShadow: "0 10px 24px rgba(139,90,43,0.22)",
                      }}
                    >
                      {t("randomizeTeams")}
                    </Button>
                  </Stack>

                  {pendingTeamAction && (
                    <Typography
                      sx={{
                        mt: 1.2,
                        color: "#7a5331",
                        fontSize: "12px",
                        fontWeight: 600,
                      }}
                    >
                      This action will apply after clicking Save.
                    </Typography>
                  )}
                </Box>
              </>
            )}

            <Box
              sx={{
                p: 2,
                borderRadius: "18px",
                background: "rgba(255,255,255,0.45)",
                border: "1px solid rgba(139, 90, 43, 0.14)",
              }}
            >
              <Typography sx={{ mb: 1.5, fontWeight: 800, color: "#5b3a1e" }}>
                {t("shareRoom")}
              </Typography>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1.2}>
                <TextField
                  fullWidth
                  value={roomUrl}
                  size="small"
                  InputProps={{ readOnly: true }}
                  inputProps={{
                    dir: "ltr",
                    style: { textAlign: "left" },
                  }}
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      borderRadius: "14px",
                      backgroundColor: "rgba(255,255,255,0.78)",
                      "& fieldset": { borderColor: "rgba(139, 90, 43, 0.22)" },
                    },
                  }}
                />
                <Button
                  variant="contained"
                  onClick={handleCopy}
                  fullWidth={isMobile}
                  sx={{
                    textTransform: "none",
                    borderRadius: "14px",
                    fontWeight: 700,
                    minWidth: { sm: "110px" },
                    background: "linear-gradient(135deg, #c89b63, #8b5a2b)",
                    boxShadow: "0 10px 24px rgba(139,90,43,0.28)",
                    "&:hover": {
                      background: "linear-gradient(135deg, #b98b54, #74481f)",
                    },
                  }}
                >
                  {copied ? t("copied") : t("copy")}
                </Button>
              </Stack>
              {copyError && (
                <Typography sx={{ color: "#b3261e", fontSize: "12px", mt: 1 }}>
                  {copyError}
                </Typography>
              )}
            </Box>
          </Stack>
        </DialogContent>

        <DialogActions
          sx={{
            px: 3,
            py: 2,
            borderTop: "1px solid rgba(139, 90, 43, 0.12)",
            background: "rgba(255,255,255,0.22)",
            justifyContent: isArabic ? "flex-start" : "flex-end",
          }}
        >
          <Button
            onClick={() => {
              setDraftLanguage(language);
              setPendingTeamAction(null);
              setOpenSettings(false);
            }}
            sx={{
              textTransform: "none",
              fontWeight: 700,
              borderRadius: "12px",
              color: "#7a5331",
            }}
          >
            {t("cancel")}
          </Button>
          <Button
            variant="contained"
            onClick={handleSaveSettings}
            sx={{
              textTransform: "none",
              fontWeight: 800,
              borderRadius: "14px",
              px: 2.5,
              backgroundColor: "#96774f",
              boxShadow: "0 12px 28px rgba(23,81,30,0.30)",
              "&:hover": {
                background: "linear-gradient(135deg, #4d7c55, #103b16)",
              },
            }}
          >
            {t("save")}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(confirmDialog)}
        dir={isArabic ? "rtl" : "ltr"}
        onClose={closeConfirmDialog}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: "30px",
            overflow: "hidden",
            background:
              "linear-gradient(180deg, rgba(255,248,235,0.98) 0%, rgba(239,216,184,0.98) 100%)",
            border: "1px solid rgba(255, 225, 184, 0.55)",
            boxShadow:
              "0 30px 80px rgba(32, 18, 9, 0.45), inset 0 1px 0 rgba(255,255,255,0.65)",
            color: "#5a3320",
            textAlign: isArabic ? "right" : "left",
          },
        }}
        BackdropProps={{
          sx: {
            backgroundColor: "rgba(18, 11, 7, 0.58)",
            backdropFilter: "blur(7px)",
          },
        }}
      >
        <Box
          sx={{
            position: "relative",
            px: { xs: 2.4, sm: 3.2 },
            pt: { xs: 3, sm: 3.4 },
            pb: 2,
            background:
              "radial-gradient(circle at 50% -10%, rgba(255,214,150,0.65), transparent 50%)",
          }}
        >
          <IconButton
            onClick={closeConfirmDialog}
            sx={{
              position: "absolute",
              right: 14,
              left: "auto",
              top: 14,
              width: 34,
              height: 34,
              color: "#79543a",
              background: "rgba(255,255,255,0.42)",
              border: "1px solid rgba(117, 80, 50, 0.12)",
              "&:hover": { background: "rgba(255,255,255,0.72)" },
            }}
            aria-label={t("closeConfirmation")}
          >
            <CloseIcon fontSize="small" />
          </IconButton>

          <Box
            sx={{
              width: 74,
              height: 74,
              mx: "auto",
              mb: 1.8,
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background:
                confirmDialog?.type === "restart"
                  ? "linear-gradient(145deg, #c99a5f 0%, #8b5e39 100%)"
                  : "linear-gradient(145deg, #b5503c 0%, #7f1d1d 100%)",
              color: "#fff8ee",
              boxShadow:
                "0 16px 28px rgba(116, 73, 35, 0.30), inset 0 2px 0 rgba(255,255,255,0.32)",
            }}
          >
            {confirmDialog?.icon}
          </Box>

          <Typography
            component="h2"
            sx={{
              textAlign: "center",
              fontSize: { xs: "1.45rem", sm: "1.7rem" },
              fontWeight: 950,
              lineHeight: 1.1,
              color: "#4b2c1d",
              letterSpacing: "0.01em",
            }}
          >
            {confirmDialog?.title}
          </Typography>

          <Typography
            sx={{
              mt: 1.2,
              mx: "auto",
              maxWidth: 390,
              textAlign: "center",
              color: "#7a563c",
              fontSize: { xs: "0.93rem", sm: "1rem" },
              lineHeight: 1.6,
              fontWeight: 650,
            }}
          >
            {confirmDialog?.message}
          </Typography>
        </Box>

        {confirmDialog?.warning && (
          <Box
            sx={{
              mx: { xs: 2.2, sm: 3 },
              mb: 2.2,
              p: 1.5,
              borderRadius: "20px",
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: 1.4,
              background: "rgba(120, 77, 42, 0.08)",
              border: "1px solid rgba(120, 77, 42, 0.13)",
            }}
          >
            <Box
              sx={{
                width: 34,
                height: 34,
                borderRadius: "50%",
                flexShrink: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "rgba(139, 86, 43, 0.14)",
                color: "#7a4f2e",
                fontWeight: 950,
              }}
            >
              !
            </Box>

            <Typography
              sx={{
                color: "#704b34",
                textAlign: isArabic ? "right" : "left",
                fontSize: "0.86rem",
                lineHeight: 1.45,
                fontWeight: 650,
              }}
            >
              {confirmDialog.warning}
            </Typography>
          </Box>
        )}

        <DialogActions
          sx={{
            px: { xs: 2.2, sm: 3 },
            pb: { xs: 2.4, sm: 3 },
            pt: 0,
            gap: 1.2,
            justifyContent: "center",
            flexDirection: {
              xs: "column-reverse",
              sm: "row",
            },
          }}
        >
          <Button
            onClick={closeConfirmDialog}
            fullWidth={isMobile}
            sx={{
              minWidth: { sm: 130 },
              height: 46,
              px: 2.4,
              textTransform: "none",
              borderRadius: "999px",
              fontWeight: 850,
              color: "#65442f",
              background: "rgba(255,255,255,0.58)",
              border: "1px solid rgba(112, 75, 48, 0.18)",
              boxShadow: "inset 0 1px 0 rgba(255,255,255,0.65)",
              "&:hover": {
                background: "rgba(255,255,255,0.82)",
                transform: "translateY(-1px)",
              },
            }}
          >
            {t("cancel")}
          </Button>

          <Button
            variant="contained"
            onClick={handleConfirmAction}
            fullWidth={isMobile}
            sx={{
              minWidth: { sm: 150 },
              height: 46,
              px: 2.6,
              textTransform: "none",
              borderRadius: "999px",
              fontWeight: 900,
              color: "#fff8ee",
              background: confirmDialog?.confirmColor || "#8d2726",
              boxShadow: "0 14px 26px rgba(80, 35, 20, 0.28)",
              "&:hover": {
                background: confirmDialog?.confirmColor || "#8d2726",
                filter: "brightness(0.94)",
                transform: "translateY(-1px)",
              },
            }}
          >
            {confirmDialog?.confirmText}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

export default GamePageHeader;
