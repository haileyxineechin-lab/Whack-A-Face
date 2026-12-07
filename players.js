// Sign-in by name + live list of players, stored in Firebase Realtime Database.
//
// How it works:
// - Each visitor gets an anonymous Firebase account (no email or password),
//   so the database can tell players apart and each one can only edit
//   their own entry.
// - The name they type is saved at /users/<their id> along with the
//   date they joined (set by Firebase's server clock, so it can't be faked).
// - Everyone who is signed in sees the list of players, updated live.
import { app } from "./firebase.js";
import {
  getAuth, onAuthStateChanged, signInAnonymously,
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  getDatabase, ref, get, set, update, onValue, query, orderByChild,
  limitToLast, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const DB_URL = "https://whack-a-face-default-rtdb.asia-southeast1.firebasedatabase.app";
const MAX_PLAYERS_SHOWN = 200;

const auth = getAuth(app);
const db = getDatabase(app, DB_URL);

const $ = (sel) => document.querySelector(sel);
const signin = $("#signin");
const form = $("#signinForm");
const nameInput = $("#signinName");
const errorEl = $("#signinError");
const submitBtn = $("#signinBtn");
const cancelBtn = $("#signinCancel");
const meBar = $("#me");
const meName = $("#meName");
const meJoined = $("#meJoined");
const changeBtn = $("#changeName");
const list = $("#playersList");
const count = $("#playersCount");
const note = $("#playersNote");

let me = null;           // { uid, name, joinedAt } once signed in
let stopListening = null;

const fmtDate = (ms) =>
  new Date(ms).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

const cleanName = (s) => s.replace(/\s+/g, " ").trim().slice(0, 24);

/* ---------------- Sign-in screen ---------------- */

function openSignin({ canCancel = false } = {}) {
  errorEl.hidden = true;
  cancelBtn.hidden = !canCancel;
  nameInput.value = me ? me.name : "";
  signin.hidden = false;
  setTimeout(() => nameInput.focus(), 0);
}

function closeSignin() {
  signin.hidden = true;
}

function showError(err) {
  const code = (err && (err.code || err.message)) || "";
  let msg = "Something went wrong. Please try again.";
  if (/operation-not-allowed|admin-restricted/.test(code)) {
    msg = "Sign-in isn't switched on yet. In the Firebase console, turn on Anonymous sign-in under Authentication.";
  } else if (/permission.denied|PERMISSION_DENIED/i.test(code)) {
    msg = "The database refused to save your name. Check the database rules in the Firebase console.";
  } else if (/network/i.test(code)) {
    msg = "Couldn't reach the server. Check your internet connection and try again.";
  }
  errorEl.textContent = msg;
  errorEl.hidden = false;
  console.error("[players]", err);
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = cleanName(nameInput.value);
  if (!name) {
    errorEl.textContent = "Please key in your name.";
    errorEl.hidden = false;
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Joining…";
  try {
    const user = auth.currentUser || (await signInAnonymously(auth)).user;
    const userRef = ref(db, `users/${user.uid}`);
    const snap = await get(userRef);
    if (snap.exists()) {
      await update(userRef, { name });                       // keep original join date
    } else {
      await set(userRef, { name, joinedAt: serverTimestamp() });
    }
    const saved = (await get(userRef)).val();
    setMe({ uid: user.uid, ...saved });
    closeSignin();
  } catch (err) {
    showError(err);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Join";
  }
});

cancelBtn.addEventListener("click", closeSignin);
changeBtn.addEventListener("click", () => openSignin({ canCancel: true }));
signin.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !cancelBtn.hidden) closeSignin();
});

/* ---------------- Signed-in state ---------------- */

function setMe(profile) {
  me = profile;
  meName.textContent = profile.name;
  meJoined.textContent = fmtDate(profile.joinedAt);
  meBar.hidden = false;

  // Also use their name as the default name for the character, if empty.
  const avatarName = document.querySelector("#avatarName");
  if (avatarName && !avatarName.value) {
    avatarName.value = profile.name;
    avatarName.dispatchEvent(new Event("input", { bubbles: true }));
  }

  listenForPlayers();
}

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    openSignin();
    return;
  }
  try {
    const snap = await get(ref(db, `users/${user.uid}`));
    if (snap.exists()) setMe({ uid: user.uid, ...snap.val() });
    else openSignin();
  } catch (err) {
    openSignin();
    showError(err);
  }
});

/* ---------------- Players list ---------------- */

function listenForPlayers() {
  if (stopListening) return;
  const q = query(ref(db, "users"), orderByChild("joinedAt"), limitToLast(MAX_PLAYERS_SHOWN));
  stopListening = onValue(q, (snap) => {
    const players = [];
    snap.forEach((child) => { players.push({ uid: child.key, ...child.val() }); });
    players.reverse(); // newest first
    renderPlayers(players);
  }, (err) => {
    note.textContent = "Couldn't load the players list.";
    note.hidden = false;
    console.error("[players]", err);
  });
}

function renderPlayers(players) {
  list.textContent = "";
  count.textContent = players.length === 1 ? "1 player" : `${players.length} players`;
  note.hidden = players.length > 0;
  if (!players.length) note.textContent = "No players yet.";

  for (const p of players) {
    const li = document.createElement("li");
    li.className = "player" + (me && p.uid === me.uid ? " is-me" : "");

    const badge = document.createElement("span");
    badge.className = "player-badge";
    badge.setAttribute("aria-hidden", "true");
    badge.textContent = (p.name || "?").trim().charAt(0).toUpperCase();

    const info = document.createElement("span");
    info.className = "player-info";
    const nm = document.createElement("strong");
    nm.textContent = p.name + (me && p.uid === me.uid ? " (you)" : "");
    const dt = document.createElement("span");
    dt.className = "player-date";
    dt.textContent = p.joinedAt ? `Joined ${fmtDate(p.joinedAt)}` : "";
    info.append(nm, dt);

    li.append(badge, info);
    list.append(li);
  }
}
