import "./style.css";
import { startGame } from "./game/engine";

const root = document.querySelector<HTMLElement>("#app");
if (!root) throw new Error("missing #app");

const game = startGame(root);

if (import.meta.hot) {
  import.meta.hot.dispose(() => game.dispose());
}
