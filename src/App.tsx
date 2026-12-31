import { useEffect } from "react";
import { useSave } from "./engine/store";
import { CaseScreen } from "./screens/case/CaseScreen";
import { Archive, Office, Start } from "./screens/Home";
import { About, Help, Profile, SettingsScreen } from "./screens/Meta";
import { Toasts, useRoute } from "./ui/common";
import { Shell } from "./ui/Shell";

export default function App() {
  const [page = "", a, b, c] = useRoute();
  const { settings } = useSave();

  useEffect(() => {
    const root = document.documentElement;
    root.style.fontSize = `${settings.textScale}%`;
    root.classList.toggle("calm", !settings.motion);
  }, [settings.textScale, settings.motion]);

  useEffect(() => { window.scrollTo(0, 0); }, [page, a, b]);

  const view =
    page === "case" ? <CaseScreen key={a} id={a} tab={b} param={c} />
    : page === "archive" ? <Archive param={a} />
    : page === "profile" ? <Profile />
    : page === "settings" ? <SettingsScreen />
    : page === "help" ? <Help />
    : page === "about" ? <About />
    : <Office />;

  return (
    <>
      {page === "" ? <Start /> : <Shell current={page === "case" ? "archive" : page}>{view}</Shell>}
      <Toasts />
    </>
  );
}
