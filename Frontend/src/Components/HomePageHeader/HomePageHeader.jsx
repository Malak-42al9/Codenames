import styles from './HomePageHeader.module.css';
import logo from "../../assets/codenames-logo1.png";
import Language from "../Language Component/Language";
export default function HomePageHeader() {
  return (
    <>
      <div className={styles.headerContainer}>
        <img src={logo} alt="" className={styles.logo} />
        <Language />
      </div>
    </>
  );
}
