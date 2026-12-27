// 저장소: Firebase 설정이 있으면 Firestore, 없으면 이 기기의 localStorage(연습 모드)
import { firebaseConfig } from "./firebase-config.js";

export const EMAIL_DOMAIN = "@family.example.com";

const DEFAULT_TASKS = {
  son: ["쓰레기 분리수거", "로봇청소기 관리", "화장실 청소", "설거지", "수건 정리", "빨래 정리"],
  daughter: ["신발장 정리", "수건 정리", "빨래 정리"],
};

function defaultTasks() {
  const make = (child) => DEFAULT_TASKS[child].map((name, i) => ({ id: `${child}${i + 1}`, name }));
  return { son: make("son"), daughter: make("daughter") };
}

const evalId = (e) => `${e.year}-${e.period}_${e.child}_${e.author}`;
const isParent = (role) => role === "dad" || role === "mom";

function demoStore() {
  const read = (key, fallback) => JSON.parse(localStorage.getItem(key)) ?? fallback;
  let current = sessionStorage.getItem("demoRole");
  return {
    demo: true,
    onUser(cb) { this.cb = cb; cb(current); },
    async login(role) { current = role; sessionStorage.setItem("demoRole", role); this.cb(role); },
    async logout() { current = null; sessionStorage.removeItem("demoRole"); this.cb(null); },
    async getTasks() { return read("tasks", defaultTasks()); },
    async saveTasks(tasks) { localStorage.setItem("tasks", JSON.stringify(tasks)); },
    async getEvals(role, year) {
      return Object.values(read("evals", {})).filter(
        (e) => e.year === year && (isParent(role) || e.child === role || e.author === role));
    },
    async saveEval(e) {
      const all = read("evals", {});
      all[evalId(e)] = e;
      localStorage.setItem("evals", JSON.stringify(all));
    },
  };
}

async function firebaseStore() {
  const base = "https://www.gstatic.com/firebasejs/10.12.2";
  const [{ initializeApp }, auth, fs] = await Promise.all([
    import(`${base}/firebase-app.js`),
    import(`${base}/firebase-auth.js`),
    import(`${base}/firebase-firestore.js`),
  ]);
  const app = initializeApp(firebaseConfig);
  const a = auth.getAuth(app);
  const db = fs.getFirestore(app);
  const tasksRef = fs.doc(db, "config", "tasks");
  return {
    demo: false,
    onUser(cb) {
      auth.onAuthStateChanged(a, (u) => cb(u ? u.email.replace(EMAIL_DOMAIN, "") : null));
    },
    login: (role, password) => auth.signInWithEmailAndPassword(a, role + EMAIL_DOMAIN, password),
    logout: () => auth.signOut(a),
    async getTasks() {
      const snap = await fs.getDoc(tasksRef);
      return snap.exists() ? snap.data() : defaultTasks();
    },
    saveTasks: (tasks) => fs.setDoc(tasksRef, tasks),
    async getEvals(role, year) {
      const col = fs.collection(db, "evals");
      // 자녀는 본인이 받은 평가와 본인이 쓴 평가만 읽을 수 있음 (firestore.rules 와 일치해야 함)
      const filters = isParent(role)
        ? [fs.where("year", "==", year)]
        : [fs.where("child", "==", role), fs.where("author", "==", role)];
      const snaps = await Promise.all(filters.map((f) => fs.getDocs(fs.query(col, f))));
      const byId = new Map(snaps.flatMap((s) => s.docs).map((d) => [d.id, d.data()]));
      return [...byId.values()].filter((e) => e.year === year);
    },
    saveEval: (e) => fs.setDoc(fs.doc(db, "evals", evalId(e)), e),
  };
}

export const createStore = () => (firebaseConfig ? firebaseStore() : demoStore());
