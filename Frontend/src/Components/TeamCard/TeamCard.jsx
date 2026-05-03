import styles from "./TeamCard.module.css";
import { useTranslation } from "react-i18next";

export default function TeamCard({
  team,
  title,
  score,
  image,
  selectedRole,
  onRoleSelect,
  teamMembers = [],
  teamReady = false,
  isSpymasterTaken = false,
  operativeSlots = 1,
  operativeCount = 0,
  canChooseRole = true,
  myPlayerId,
}) {
  const { t } = useTranslation();

  const safeOperativeSlots = Math.max(1, Number(operativeSlots) || 1);
  const safeOperativeCount = Math.max(0, Number(operativeCount) || 0);

  const hasOpenOperativeSlot = safeOperativeCount < safeOperativeSlots;
  const showSpymasterButton = canChooseRole && !isSpymasterTaken;
  const showOperativeButton = canChooseRole && hasOpenOperativeSlot;
  const showRoleActions = showSpymasterButton || showOperativeButton;

  return (
    <div className={`${styles.card} ${styles[team]}`}>
      <div className={styles.innerFrame}>
        <div className={styles.header}>
          <div className={styles.headerGlow}></div>
          <h2 className={styles.title}>{t(title)}</h2>
          <p className={styles.subtitle}>
            {teamReady
              ? t("players")
              : selectedRole
                ? t(selectedRole)
                : t("chooseRole")}
          </p>
        </div>

        <div className={styles.imageSection}>
          <div className={styles.imageOverlay}></div>
          <img src={image} alt={title} className={styles.characterImage} />
        </div>

        <div className={styles.bottomSection}>
          <div className={styles.scoreWrapper}>
            <span className={styles.scoreLabel}>{t("cardLeft")}</span>
            <div className={styles.scoreBox}>{score}</div>
          </div>

          {teamMembers.length > 0 && (
            <div className={styles.membersSection}>
              <p className={styles.membersTitle}>{t("teamMembers")}</p>

              <div className={styles.membersList}>
                {teamMembers.map((member) => {
                  const isMe = String(member.id) === String(myPlayerId);

                  return (
                    <div
                      key={member.id}
                      className={`${styles.memberChip} ${isMe ? styles.me : ""}`}
                    >
                      <span className={styles.memberName}>
                        {member.nickname} {isMe && t("youInParentheses")}
                      </span>

                      {member.role && (
                        <span className={styles.memberRole}>
                          {t(member.role)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {showRoleActions && (
            <div className={styles.actions}>
              {showSpymasterButton && (
                <button
                  className={`${styles.roleButton} ${styles.primaryButton}`}
                  onClick={() => onRoleSelect("spymaster")}
                >
                  {t("spymaster")}
                </button>
              )}

              {showOperativeButton && (
                <button
                  className={`${styles.roleButton} ${styles.secondaryButton}`}
                  onClick={() => onRoleSelect("operative")}
                >
                  {t("operative")}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
