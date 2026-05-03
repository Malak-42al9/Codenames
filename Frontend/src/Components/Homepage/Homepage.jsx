import styles from "./Homepage.module.css";
import nameBox from "../../assets/name-box.png";
import { useNavigate } from "react-router-dom";
import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import TextField from "@mui/material/TextField";
import { QRCodeCanvas } from "qrcode.react";
import HomePageHeader from "../HomePageHeader/HomePageHeader";
import { createRoom, joinRoom } from "../../api/roomApi";

const NICKNAME_STORAGE_KEY = "codenames_nickname";
const MIN_NICKNAME_LENGTH = 2;
const MAX_NICKNAME_LENGTH = 20;

function sanitizeNickname(value) {
  return value.replace(/\s+/g, " ").trim();
}

function isValidNickname(value) {
  const cleaned = sanitizeNickname(value);
  return (
    cleaned.length >= MIN_NICKNAME_LENGTH &&
    cleaned.length <= MAX_NICKNAME_LENGTH
  );
}

function getNicknameError(value, t) {
  const cleaned = sanitizeNickname(value);

  if (!cleaned) return t("nicknameRequired");
  if (cleaned.length < MIN_NICKNAME_LENGTH)
    return t("nicknameMin", { min: MIN_NICKNAME_LENGTH });
  if (cleaned.length > MAX_NICKNAME_LENGTH)
    return t("nicknameMax", { max: MAX_NICKNAME_LENGTH });

  return "";
}

export default function Homepage({
  joinLinkMode = false,
  onJoinByLink,
}) {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  const [nickname, setNickname] = useState("");
  const [openRoomDialog, setOpenRoomDialog] = useState(false);
  const [copied, setCopied] = useState(false);
  const [roomId, setRoomId] = useState("");
  const [loading, setLoading] = useState(false);
  const isArabic = i18n.language?.startsWith("ar");

  const steps = [
    { number: 1, colorClass: styles.orange, textKey: "step1" },
    { number: 2, colorClass: styles.green, textKey: "step2" },
    { number: 3, colorClass: styles.red, textKey: "step3" },
  ];

  const roomLink = useMemo(() => {
    if (!roomId) return "";
    return `${window.location.origin}/game/${roomId}`;
  }, [roomId]);

  const handleNicknameChange = (e) => {
    setNickname(e.target.value);
  };

  const handleEnter = async () => {
    const cleaned = sanitizeNickname(nickname);
    const error = getNicknameError(cleaned, t);

    if (error) {
      alert(error);
      return;
    }

    if (joinLinkMode) {
      sessionStorage.setItem(NICKNAME_STORAGE_KEY, cleaned);
      onJoinByLink?.(cleaned);
      return;
    }

    try {
      setLoading(true);

      sessionStorage.setItem(NICKNAME_STORAGE_KEY, cleaned);

      const room = await createRoom();
      const player = await joinRoom(room.code, cleaned);

      setRoomId(room.code);

      sessionStorage.setItem("playerId", String(player.id));
      sessionStorage.setItem("roomCode", room.code);

      setOpenRoomDialog(true);
    } catch (error) {
      console.error("Failed to create and join room:", error);
      alert(t("failedToCreateRoom"));
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!roomLink) return;
    try {
      await navigator.clipboard.writeText(roomLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error("Failed to copy link:", error);
    }
  };

  const handleStartGame = () => {
    const cleanedNickname = sanitizeNickname(nickname);
    if (!isValidNickname(cleanedNickname) || !roomId) return;

    sessionStorage.setItem(NICKNAME_STORAGE_KEY, cleanedNickname);

    navigate(`/game/${roomId}`, {
      state: { nickname: cleanedNickname },
    });
  };

  return (
    <div className={styles.page}>
      <HomePageHeader />

      <div className={styles.container}>
        <section
          className={`${styles.instructionsBoard} ${
            isArabic ? styles.arabicInstructionsBoard : ""
          }`}
          aria-label={t("howToPlay")}
          dir={isArabic ? "rtl" : "ltr"}
        >
          <div className={styles.instructionsInner}>
            <div className={styles.instructionsHeader}>
              <h2 className={styles.instructionsTitle}>{t("howToPlay")}</h2>
            </div>

            <div className={styles.instructionsList}>
              {steps.map((step) => (
                <div className={styles.instructionItem} key={step.number}>
                  <div
                    className={`${styles.stepBadge} ${step.colorClass}`}
                    aria-hidden="true"
                  >
                    {step.number}
                  </div>

                  <p className={styles.stepText}>{t(step.textKey)}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className={styles.nameBox}>
          <img src={nameBox} alt="" className={styles.nameBoxImg} />

          <div className={styles.nicknameContainer}>
            <label>
              {joinLinkMode
                ? t("enterNicknameToJoin")
                : t("nickname")}
            </label>

            <input
              type="text"
              value={nickname}
              onChange={handleNicknameChange}
              maxLength={MAX_NICKNAME_LENGTH}
              className={styles.nicknameInput}
            />

            <button
              className={styles.enterBtn}
              onClick={handleEnter}
              disabled={!isValidNickname(nickname) || loading}
            >
              {joinLinkMode
                ? t("join")
                : loading
                  ? t("creatingRoom")
                  : t("enter")}
            </button>
          </div>
        </div>
      </div>

      <Dialog
        open={!joinLinkMode && openRoomDialog}
        onClose={() => setOpenRoomDialog(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: { xs: "18px", sm: "24px" },
            overflow: "hidden",
            width: "100%",
            maxWidth: { xs: "92vw", sm: "600px" },
            m: { xs: 1.5, sm: 2 },
            background:
              "linear-gradient(180deg, rgba(255,244,226,0.98) 0%, rgba(245,226,197,0.98) 100%)",
            border: "1px solid rgba(140, 94, 45, 0.28)",
            boxShadow: "0 24px 50px rgba(55, 28, 8, 0.35)",
          },
        }}
      >
        <DialogTitle
          sx={{
            textAlign: "center",
            fontWeight: 800,
            color: "#7a4b24",
            fontSize: { xs: "1.2rem", sm: "1.6rem" },
          }}
        >
          {t("roomReady")}
        </DialogTitle>

        <DialogContent sx={{ px: { xs: 2, sm: 4 }, py: 2 }}>
          <Stack spacing={{ xs: 2, sm: 3 }} alignItems="center">
            <Typography
              sx={{
                color: "#6d4a2d",
                fontWeight: 600,
                textAlign: "center",
                fontSize: { xs: "0.95rem", sm: "1rem" },
              }}
            >
              {t("shareLink")}
            </Typography>

            <div className={styles.qrBox}>
              <QRCodeCanvas value={roomLink} size={170} />
            </div>

            <TextField
              fullWidth
              value={roomLink}
              InputProps={{ readOnly: true }}
              inputProps={{
                dir: "ltr",
                style: {
                  textAlign: isArabic ? "center" : "left",
                },
              }}
              size="medium"
              sx={{
                "& .MuiOutlinedInput-root": {
                  borderRadius: "14px",
                  backgroundColor: "rgba(255,255,255,0.7)",
                },
                "& .MuiOutlinedInput-input": {
                  textAlign: isArabic ? "center" : "left",
                },
              }}
            />

            <Button
              variant="contained"
              onClick={handleCopy}
              sx={{
                textTransform: "none",
                borderRadius: "12px",
                px: 3,
                fontWeight: 700,
                background: "linear-gradient(135deg, #c78a3d, #8b5a2b)",
              }}
            >
              {copied ? t("copied") : t("copyLink")}
            </Button>
          </Stack>
        </DialogContent>

        <DialogActions
          sx={{
            justifyContent: "center",
            pb: 3,
            px: 2,
            flexWrap: "wrap",
            gap: 1,
          }}
        >
          <Button
            onClick={() => setOpenRoomDialog(false)}
            sx={{
              textTransform: "none",
              color: "#7a5a3a",
              fontWeight: 700,
            }}
          >
            {t("cancel")}
          </Button>

          <Button
            variant="contained"
            onClick={handleStartGame}
            disabled={!roomId || !isValidNickname(nickname)}
            sx={{
              textTransform: "none",
              borderRadius: "12px",
              px: 3,
              fontWeight: 800,
              background: "linear-gradient(135deg, #3da574, #20724d)",
            }}
          >
            {t("startGame")}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}
