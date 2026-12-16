import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  doc,
  setDoc,
  deleteDoc,
  query,
  where,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// Your ITU-LMS Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBgd6YvZ75THGaZt42hJLW9PTjxBV_89a0",
  authDomain: "itu-lms-39ef7.firebaseapp.com",
  projectId: "itu-lms-39ef7",
  storageBucket: "itu-lms-39ef7.firebasestorage.app",
  messagingSenderId: "387510383167",
  appId: "1:387510383167:web:8eecf79b3183a4175cbe8a"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let currentUser = null;
let isRegisterMode = false;
let allCourses = [];
let allAssignments = [];
let userCompletedIds = new Set();
let activeCourseId = null;

const authSection = document.getElementById("auth-section");
const navbar = document.getElementById("navbar");
const dashboardSection = document.getElementById("dashboard-section");
const coursesSection = document.getElementById("courses-section");
const courseDetailsSection = document.getElementById("course-details-section");

const tabLogin = document.getElementById("tab-login");
const tabRegister = document.getElementById("tab-register");
const nameGroup = document.getElementById("name-group");
const authSubmitBtn = document.getElementById("auth-submit-btn");
const authError = document.getElementById("auth-error");

tabLogin.addEventListener("click", () => {
  isRegisterMode = false;
  tabLogin.classList.add("active");
  tabRegister.classList.remove("active");
  nameGroup.classList.add("hidden");
  authSubmitBtn.textContent = "Login";
  authError.textContent = "";
});

tabRegister.addEventListener("click", () => {
  isRegisterMode = true;
  tabRegister.classList.add("active");
  tabLogin.classList.remove("active");
  nameGroup.classList.remove("hidden");
  authSubmitBtn.textContent = "Create Account";
  authError.textContent = "";
});

document.getElementById("auth-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  authError.textContent = "";
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const fullName = document.getElementById("full-name").value.trim();

  try {
    if (isRegisterMode) {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await setDoc(doc(db, "users", cred.user.uid), {
        name: fullName || "ITU Student",
        email: email,
        createdAt: serverTimestamp()
      });
    } else {
      await signInWithEmailAndPassword(auth, email, password);
    }
  } catch (err) {
    authError.textContent = err.message;
  }
});

document.getElementById("logout-btn").addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, async (user) => {
  currentUser = user;
  if (user) {
    authSection.classList.add("hidden");
    navbar.classList.remove("hidden");
    document.getElementById("user-display").textContent = user.email;
    showSection("dashboard");
    await loadAllData();
  } else {
    authSection.classList.remove("hidden");
    navbar.classList.add("hidden");
    dashboardSection.classList.add("hidden");
    coursesSection.classList.add("hidden");
    courseDetailsSection.classList.add("hidden");
  }
});

function showSection(name) {
  dashboardSection.classList.add("hidden");
  coursesSection.classList.add("hidden");
  courseDetailsSection.classList.add("hidden");
  document.getElementById("nav-dashboard").classList.remove("active");
  document.getElementById("nav-courses").classList.remove("active");

  if (name === "dashboard") {
    dashboardSection.classList.remove("hidden");
    document.getElementById("nav-dashboard").classList.add("active");
  } else if (name === "courses") {
    coursesSection.classList.remove("hidden");
    document.getElementById("nav-courses").classList.add("active");
  } else if (name === "details") {
    courseDetailsSection.classList.remove("hidden");
    document.getElementById("nav-courses").classList.add("active");
  }
}

document.getElementById("nav-dashboard").addEventListener("click", () => {
  showSection("dashboard");
  renderDashboard();
});
document.getElementById("nav-courses").addEventListener("click", () => {
  showSection("courses");
  renderCourses();
});
document.getElementById("back-to-courses-btn").addEventListener("click", () => {
  showSection("courses");
});

// Load Courses, Assignments, and User Completions from Firestore
async function loadAllData() {
  const courseSnap = await getDocs(collection(db, "courses"));
  allCourses = courseSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

  const assignSnap = await getDocs(collection(db, "assignments"));
  allAssignments = assignSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

  const compQuery = query(
    collection(db, "completions"),
    where("userId", "==", currentUser.uid)
  );
  const compSnap = await getDocs(compQuery);
  userCompletedIds = new Set(compSnap.docs.map((d) => d.data().assignmentId));

  renderDashboard();
  renderCourses();
  if (activeCourseId) openCourseDetails(activeCourseId);
}

// Render Dashboard
function renderDashboard() {
  document.getElementById("stat-courses").textContent = allCourses.length;
  document.getElementById("stat-assignments").textContent = allAssignments.length;
  document.getElementById("stat-completed").textContent = userCompletedIds.size;

  const dashCourses = document.getElementById("dashboard-courses-list");
  dashCourses.innerHTML = allCourses.length
    ? allCourses.slice(0, 4).map((c) => `
        <div class="list-item">
          <div>
            <strong>${c.code}: ${c.name}</strong>
            <div class="instructor-tag">Instructor: ${c.instructor}</div>
          </div>
          <button class="btn-primary" onclick="window.viewCourse('${c.id}')">Open</button>
        </div>
      `).join("")
    : "<p class='subtitle'>No courses added yet.</p>";

  const dashAssign = document.getElementById("dashboard-assignments-list");
  dashAssign.innerHTML = allAssignments.length
    ? allAssignments.slice(0, 5).map((a) => {
        const done = userCompletedIds.has(a.id);
        return `
          <div class="list-item">
            <div>
              <strong>${a.title}</strong>
              <div class="instructor-tag">Due: ${a.deadline}</div>
            </div>
            ${done ? "<span class='completed-badge'>Completed</span>" : "<span class='badge'>Pending</span>"}
          </div>
        `;
      }).join("")
    : "<p class='subtitle'>No assignments posted yet.</p>";
}

// Add Course Form
document.getElementById("toggle-add-course-btn").addEventListener("click", () => {
  document.getElementById("add-course-card").classList.toggle("hidden");
});

document.getElementById("add-course-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  await addDoc(collection(db, "courses"), {
    code: document.getElementById("course-code").value.trim(),
    name: document.getElementById("course-name").value.trim(),
    instructor: document.getElementById("instructor-name").value.trim(),
    description: document.getElementById("course-desc").value.trim(),
    createdBy: currentUser.uid,
    createdAt: serverTimestamp()
  });
  e.target.reset();
  document.getElementById("add-course-card").classList.add("hidden");
  await loadAllData();
});

// Render Courses Grid
function renderCourses() {
  const grid = document.getElementById("courses-grid");
  grid.innerHTML = allCourses.length
    ? allCourses.map((c) => `
        <div class="card course-card">
          <div>
            <span class="badge">${c.code}</span>
            <h3>${c.name}</h3>
            <p class="instructor-tag">Instructor: ${c.instructor}</p>
            <p>${c.description}</p>
          </div>
          <button class="btn-primary" style="margin-top:1rem;" onclick="window.viewCourse('${c.id}')">
            View Course & Assignments
          </button>
        </div>
      `).join("")
    : "<p class='subtitle'>No ITU courses available. Click '+ Add New Course' to create one.</p>";
}

// Open Course Details & Assignments
window.viewCourse = (courseId) => openCourseDetails(courseId);

function openCourseDetails(courseId) {
  activeCourseId = courseId;
  const course = allCourses.find((c) => c.id === courseId);
  if (!course) return;

  document.getElementById("detail-course-code").textContent = course.code;
  document.getElementById("detail-course-name").textContent = course.name;
  document.getElementById("detail-instructor").textContent = course.instructor;
  document.getElementById("detail-course-desc").textContent = course.description;

  const courseAssignments = allAssignments.filter((a) => a.courseId === courseId);
  const list = document.getElementById("course-assignments-list");

  list.innerHTML = courseAssignments.length
    ? courseAssignments.map((a) => {
        const isDone = userCompletedIds.has(a.id);
        return `
          <div class="list-item">
            <div>
              <h4>${a.title}</h4>
              <p class="instructor-tag">Deadline: ${a.deadline}</p>
              <p>${a.description}</p>
            </div>
            <button class="${isDone ? "btn-secondary" : "btn-primary"}" onclick="window.toggleComplete('${a.id}')">
              ${isDone ? "✓ Completed" : "Mark Completed"}
            </button>
          </div>
        `;
      }).join("")
    : "<p class='subtitle'>No assignments created for this course yet.</p>";

  showSection("details");
}

// Add Assignment Form
document.getElementById("toggle-add-assignment-btn").addEventListener("click", () => {
  document.getElementById("add-assignment-card").classList.toggle("hidden");
});

document.getElementById("add-assignment-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!activeCourseId) return;
  await addDoc(collection(db, "assignments"), {
    courseId: activeCourseId,
    title: document.getElementById("assign-title").value.trim(),
    deadline: document.getElementById("assign-deadline").value,
    description: document.getElementById("assign-desc").value.trim(),
    createdAt: serverTimestamp()
  });
  e.target.reset();
  document.getElementById("add-assignment-card").classList.add("hidden");
  await loadAllData();
});

// Toggle Assignment Completion Status
window.toggleComplete = async (assignmentId) => {
  const docId = `${currentUser.uid}_${assignmentId}`;
  const ref = doc(db, "completions", docId);
  if (userCompletedIds.has(assignmentId)) {
    await deleteDoc(ref);
  } else {
    await setDoc(ref, {
      userId: currentUser.uid,
      assignmentId: assignmentId,
      completedAt: serverTimestamp()
    });
  }
  await loadAllData();
};