    import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

    const SUPABASE_URL = "https://qgflufmsmwwnjkgmrqsf.supabase.co";
    const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_MR5kMTEeJ23Da3PIRA7J_g_4A8VNlTF";

    const supabase = createClient(
      SUPABASE_URL,
      SUPABASE_PUBLISHABLE_KEY
      
    );
    let currentSession = null;
let savedProgramNames = new Set();

let currentAssessmentAttemptId = null;
let savedAssessmentAttemptId = null;
    const pages = [...document.querySelectorAll("[data-page]")];
      const navLinks = [...document.querySelectorAll("[data-nav]")];
      const menuToggle = document.querySelector(".menu-toggle");
      const mobileNav = document.querySelector(".mobile-nav");
      const themeButtons = document.querySelectorAll(".theme-toggle");
      const toast = document.querySelector(".toast");
      const validPages = pages.map((page) => page.dataset.page);
      
      function getPreferredTheme() {
        const savedTheme = localStorage.getItem("program-compass-theme");
        if (savedTheme === "light" || savedTheme === "dark") return savedTheme;
        return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
      }
      
      function applyTheme(theme) {
        document.documentElement.dataset.theme = theme;
        localStorage.setItem("program-compass-theme", theme);
      
        const isDark = theme === "dark";
        document.querySelectorAll(".theme-toggle").forEach((button) => {
          button.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} mode`);
        });
      
        const metaTheme = document.querySelector('meta[name="theme-color"]');
        metaTheme?.setAttribute("content", isDark ? "#060a18" : "#4a4ff0");
      }
      
      function toggleTheme() {
        const currentTheme = document.documentElement.dataset.theme;
        applyTheme(currentTheme === "dark" ? "light" : "dark");
      }
      
      function closeMenu() {
        mobileNav.classList.remove("is-open");
        menuToggle.setAttribute("aria-expanded", "false");
        menuToggle.setAttribute("aria-label", "Open menu");
        document.body.classList.remove("menu-open");
      }
      
      function showPage() {
  const requestedPage = window.location.hash.replace("#", "") || "home";
  const pageName = validPages.includes(requestedPage) ? requestedPage : "home";

  if (
    (pageName === "dashboard" || pageName === "profile") &&
    !currentSession
  ) {
    showToast("Please log in to access your account.");
    window.location.hash = "#login";
    return;
  }

  pages.forEach((page) => {
    page.classList.toggle("is-active", page.dataset.page === pageName);
  });

  navLinks.forEach((link) => {
    const isActive = link.dataset.nav === pageName;
    link.classList.toggle("is-active", isActive);

    if (isActive) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  const isAuthPage = pageName === "login" || pageName === "register";

  document.querySelector(".site-header").style.display = isAuthPage ? "none" : "";
  document.querySelector(".site-footer").style.display = isAuthPage ? "none" : "";

  closeMenu();
  window.scrollTo({ top: 0, behavior: "instant" });

  if (pageName !== requestedPage) {
    history.replaceState(null, "", "#home");
  }
}
      
      let toastTimer;
      function showToast(message) {
        toast.textContent = message;
        toast.classList.add("is-visible");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 3200);
      }
      

async function loadSavedPrograms() {
  if (!currentSession) {
    savedProgramNames.clear();
    renderSavedPrograms();
    return;
  }

  const { data, error } = await supabase
    .from("saved_programs")
    .select("program_name")
    .eq("user_id", currentSession.user.id);

  if (error) {
    showToast("Unable to load saved programs.");
    return;
  }

  savedProgramNames = new Set(
    data.map((program) => program.program_name)
  );

  renderSavedPrograms();
  updateSaveButtons();
}
async function loadAssessmentHistory() {
  const container = document.getElementById("assessment-history-list");

  if (!container) return;

  if (!currentSession) {
    renderAssessmentHistory([]);
    return;
  }

  const { data, error } = await supabase
    .from("assessment_history")
    .select("id, interest_results, reality_results, recommendations, created_at")
    .eq("user_id", currentSession.user.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Assessment history loading error:", error);
    container.innerHTML = `
      <div class="empty-state">
        <h3>Unable to load history</h3>
        <p>Please refresh the page and try again.</p>
      </div>
    `;
    return;
  }

  renderAssessmentHistory(data || []);
}

function renderAssessmentHistory(history) {
  const container = document.getElementById("assessment-history-list");

  if (!container) return;

  if (history.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <span>◷</span>
        <h3>No assessment history yet</h3>
        <p>Complete both quizzes to save your results here.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = history.map((attempt) => {
    const date = new Date(attempt.created_at).toLocaleString(
      "en-PH",
      {
        dateStyle: "medium",
        timeStyle: "short"
      }
    );

    const interests = attempt.interest_results || [];
    const reality = attempt.reality_results || {};
    const recommendations = attempt.recommendations || [];

    const interestHTML = interests.map((item) => `
      <li>
        ${escapeHistoryText(item.category)}:
        ${Number(item.percentage || 0).toFixed(1)}%
      </li>
    `).join("");

    const recommendationsHTML = recommendations.map((program, index) => `
      <li>
        <strong>${index + 1}. ${escapeHistoryText(program.name)}</strong>
        <span>
          Overall: ${Number(program.overallScore || 0).toFixed(1)}%
        </span>
      </li>
    `).join("");

    return `
      <article class="history-item">
        <div class="history-item-heading">
          <h3>Assessment Attempt</h3>
          <small>${escapeHistoryText(date)}</small>
        </div>

        <div class="history-result">
          <strong>Interest Profile</strong>
          <ul>${interestHTML || "<li>No interest results available.</li>"}</ul>
        </div>

        <div class="history-result">
          <strong>Reality Assessment</strong>
          <p>
            Academic readiness:
            ${Number(reality.academicPercentage || 0).toFixed(1)}%
          </p>
        </div>

        <div class="history-result">
          <strong>Top Program Recommendations</strong>
          <ol>
            ${recommendationsHTML || "<li>No recommendations available.</li>"}
          </ol>
        </div>
      </article>
    `;
  }).join("");
}

function escapeHistoryText(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}
function renderSavedPrograms() {
  const container = document.getElementById("saved-programs-list");

  if (!container) return;

  if (savedProgramNames.size === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <span>☆</span>
        <h3>No saved programs yet</h3>
        <p>Programs you bookmark will appear here.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = [...savedProgramNames].map((name) => `
    <div class="saved-program-item">
      <span class="saved-program-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24"><path d="M7 3h10a1 1 0 0 1 1 1v17l-6-4-6 4V4a1 1 0 0 1 1-1Z"></path></svg>
      </span>
      <div class="saved-program-info">
        <h3>${name}</h3>
        <small>Saved to your shortlist</small>
      </div>
      <button
        class="remove-saved-program"
        type="button"
        data-remove-program="${name}"
        aria-label="Remove ${name} from saved programs"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"></path></svg>
        <span class="remove-label">Remove</span>
      </button>
    </div>
  `).join("");
}

function updateSaveButtons() {
  document.querySelectorAll(".save-program-button").forEach((button) => {
    const isSaved = savedProgramNames.has(button.dataset.saveProgram);

    button.textContent = isSaved ? "✓ Saved" : "☆ Save Program";
    button.disabled = isSaved;
  });
}
async function saveAssessmentHistory(
  interestResults,
  realityResults,
  recommendations
) {
  if (!currentSession) {
    showToast("Please log in to save your assessment history.");
    return;
  }

  if (
    !currentAssessmentAttemptId ||
    savedAssessmentAttemptId === currentAssessmentAttemptId
  ) {
    return;
  }

  const savedRecommendations = recommendations.map((program) => ({
    name: program.name,
    category: program.category,
    description: program.description,
    interestMatch: program.interestMatch,
    realityFit: program.realityFit,
    overallScore: program.overallScore,
    preparationAreas: program.preparationAreas
  }));

  try {
    const { error } = await supabase
      .from("assessment_history")
      .insert({
        user_id: currentSession.user.id,
        interest_results: interestResults,
        reality_results: realityResults,
        recommendations: savedRecommendations
      });

    if (error) {
      showToast("Unable to save assessment history: " + error.message);
      return;
    }

    savedAssessmentAttemptId = currentAssessmentAttemptId;
    showToast("Assessment results saved successfully!");
  } catch (error) {
    showToast("Unable to save assessment history. Please try again.");
    console.error("Assessment history error:", error);
  }
}

      applyTheme(getPreferredTheme());
      
      window.addEventListener("hashchange", showPage);
      
      themeButtons.forEach((button) => button.addEventListener("click", toggleTheme));
      
      menuToggle.addEventListener("click", () => {
        const isOpen = mobileNav.classList.toggle("is-open");
        menuToggle.setAttribute("aria-expanded", String(isOpen));
        menuToggle.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
        document.body.classList.toggle("menu-open", isOpen);
      });
      
      document.addEventListener("click", (event) => {
        const noticeButton = event.target.closest("[data-notice]");
        if (noticeButton) showToast(noticeButton.dataset.notice);
      });
      


document.addEventListener("click", async (event) => {
  const saveButton = event.target.closest(".save-program-button");
  const removeButton = event.target.closest(".remove-saved-program");

  if (saveButton) {
    if (!currentSession) {
      showToast("Please log in to save programs.");
      return;
    }

    const programName = saveButton.dataset.saveProgram;

    if (savedProgramNames.has(programName)) return;

    saveButton.disabled = true;
    saveButton.textContent = "Saving...";

    const { error } = await supabase
      .from("saved_programs")
      .insert({
        user_id: currentSession.user.id,
        program_name: programName
      });

    if (error) {
      saveButton.disabled = false;
      saveButton.textContent = "☆ Save Program";
      showToast(error.message);
      return;
    }

    savedProgramNames.add(programName);
    updateSaveButtons();
    renderSavedPrograms();
    showToast("Program saved successfully!");
  }

  if (removeButton) {
    const programName = removeButton.dataset.removeProgram;
    const item = removeButton.closest(".saved-program-item");

    if (removeButton.disabled) return;

    // 1. Press feedback on the button
    removeButton.disabled = true;
    removeButton.classList.add("is-pressed");
    removeButton.querySelector(".remove-label").textContent = "Removing...";

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, reduceMotion ? 0 : ms));

    // Delete in the database while the press animation plays
    const [{ error }] = await Promise.all([
      supabase
        .from("saved_programs")
        .delete()
        .eq("user_id", currentSession.user.id)
        .eq("program_name", programName),
      wait(300)
    ]);

    if (error) {
      removeButton.disabled = false;
      removeButton.classList.remove("is-pressed");
      removeButton.querySelector(".remove-label").textContent = "Remove";
      showToast(error.message);
      return;
    }

    // 2. Slide the card out and collapse its space, then remove it
    if (item) {
      item.style.maxHeight = `${item.offsetHeight}px`;
      void item.offsetHeight;
      item.classList.add("is-removing");
      await wait(480);
    }

    savedProgramNames.delete(programName);

    if (item && savedProgramNames.size > 0) {
      item.remove();
    } else {
      renderSavedPrograms();
    }

    updateSaveButtons();
    showToast("Program removed successfully.");
  }
});



      document.querySelectorAll("[data-demo-form]").forEach((form) => {
        form.addEventListener("submit", (event) => {
          event.preventDefault();
          showToast("This is a visual preview. Account features will be connected in a future stage.");
        });
      });
      
      document.querySelectorAll(".filter-chip").forEach((button) => {
        button.addEventListener("click", () => {
          const filter = button.dataset.filter;
      
          document.querySelectorAll(".filter-chip").forEach((chip) => {
            chip.classList.toggle("is-active", chip === button);
          });
      
          document.querySelectorAll(".program-card").forEach((card) => {
            const shouldShow = filter === "all" || card.dataset.category === filter;
            card.classList.toggle("is-hidden", !shouldShow);
          });
        });
      });

    const interestQuizButton = document.getElementById("start-interest-quiz");

if (localStorage.getItem("interestQuizCompleted") === "true") {
  document.getElementById("interest-quiz-status").hidden = false;
  interestQuizButton.hidden = false;
  interestQuizButton.textContent = "Retake Interest Quiz";
}
    const interestQuizApp = document.getElementById("interest-quiz-app");

    const interestCategories = {
      healthcare: "Healthcare",
      education: "Education",
      technology: "Technology",
      engineering: "Engineering",
      business: "Business",
      science: "Science",
      communication: "Communication",
      creativity: "Creativity"
    };

   
const interestQuestions = [
  {
    question: "Which activity would you enjoy most?",
    options: [
      ["Helping people improve their health", "healthcare"],
      ["Teaching someone a new skill", "education"],
      ["Creating a useful computer application", "technology"],
      ["Designing or building something", "engineering"],
      ["Starting a small business", "business"]
    ]
  },
  {
    question: "Which school activity interests you most?",
    options: [
      ["Conducting a science experiment", "science"],
      ["Presenting ideas to an audience", "communication"],
      ["Creating an artwork or design", "creativity"],
      ["Learning about health and wellness", "healthcare"],
      ["Explaining a lesson to classmates", "education"]
    ]
  },
  {
    question: "What kind of problem would you like to solve?",
    options: [
      ["Developing a digital solution", "technology"],
      ["Improving buildings or infrastructure", "engineering"],
      ["Managing money or resources", "business"],
      ["Discovering how nature works", "science"],
      ["Sharing important information with people", "communication"]
    ]
  },
  {
    question: "Which project sounds most interesting?",
    options: [
      ["Creating an original artwork", "creativity"],
      ["Organizing a health awareness activity", "healthcare"],
      ["Helping younger students learn", "education"],
      ["Developing a website or application", "technology"],
      ["Designing a machine or structure", "engineering"]
    ]
  },
  {
    question: "What would you enjoy learning more about?",
    options: [
      ["How businesses operate", "business"],
      ["How the human body works", "science"],
      ["How people communicate and share ideas", "communication"],
      ["How visual designs influence people", "creativity"],
      ["How to care for people's health", "healthcare"]
    ]
  },
  {
    question: "Which role would you prefer in a group?",
    options: [
      ["Explaining concepts to others", "education"],
      ["Building or testing a project", "technology"],
      ["Planning and organizing the project", "engineering"],
      ["Leading and managing the team", "business"],
      ["Researching and analyzing information", "science"]
    ]
  },
  {
    question: "Which task sounds most satisfying?",
    options: [
      ["Speaking and presenting ideas", "communication"],
      ["Creating designs or visual content", "creativity"],
      ["Supporting people who need care", "healthcare"],
      ["Helping someone understand a difficult topic", "education"],
      ["Solving problems using computers", "technology"]
    ]
  },
  {
    question: "Which topic would you choose for a research project?",
    options: [
      ["New engineering inventions", "engineering"],
      ["Business and entrepreneurship", "business"],
      ["Scientific discoveries", "science"],
      ["Media and public communication", "communication"],
      ["Art, design, and creative expression", "creativity"]
    ]
  },
  {
    question: "What would you like to contribute to society?",
    options: [
      ["Better healthcare services", "healthcare"],
      ["Better learning opportunities", "education"],
      ["Useful digital tools and technology", "technology"],
      ["Safer and better infrastructure", "engineering"],
      ["New business opportunities", "business"]
    ]
  },
  {
    question: "Which activity would you choose during your free time?",
    options: [
      ["Reading about scientific discoveries", "science"],
      ["Creating videos or sharing information", "communication"],
      ["Drawing, editing, or making designs", "creativity"],
      ["Learning about health and wellness", "healthcare"],
      ["Reading or learning something new to teach others", "education"]
    ]
  },
  {
    question: "Which challenge would interest you?",
    options: [
      ["Learning a new programming language", "technology"],
      ["Designing a practical solution to a problem", "engineering"],
      ["Planning a business idea", "business"],
      ["Investigating a scientific question", "science"],
      ["Creating a campaign that reaches people", "communication"]
    ]
  },
  {
    question: "Which achievement would make you proud?",
    options: [
      ["Creating something original and meaningful", "creativity"],
      ["Helping someone improve their health", "healthcare"],
      ["Inspiring someone to learn and grow", "education"],
      ["Building a useful digital product", "technology"],
      ["Designing something that solves a real-world problem", "engineering"]
    ]
  }
];

let currentInterestQuestion = 0;
let interestAnswers = Array(interestQuestions.length).fill("");

interestQuizButton?.addEventListener("click", () => {
  renderInterestQuiz();
  interestQuizApp.scrollIntoView({ behavior: "smooth" });
});

function renderInterestQuiz() {
  currentInterestQuestion = 0;
  interestAnswers = Array(interestQuestions.length).fill("");
  renderInterestQuestion();
}

const realityQuestions = [
  {
    question: "How comfortable are you with mathematics?",
    category: "academic",
    options: [
      { text: "Very comfortable", score: 5 },
      { text: "Comfortable", score: 4 },
      { text: "Somewhat comfortable", score: 3 },
      { text: "Not very comfortable", score: 2 },
      { text: "I find it very challenging", score: 1 }
    ]
  },
  {
    question: "How comfortable are you with science subjects?",
    category: "academic",
    options: [
      { text: "Very comfortable", score: 5 },
      { text: "Comfortable", score: 4 },
      { text: "Somewhat comfortable", score: 3 },
      { text: "Not very comfortable", score: 2 },
      { text: "I find them very challenging", score: 1 }
    ]
  },
  {
    question: "How comfortable are you with memorizing lessons, terms, and information?",
    category: "learning",
    options: [
      { text: "Very comfortable", score: 5 },
      { text: "Comfortable", score: 4 },
      { text: "Somewhat comfortable", score: 3 },
      { text: "Not very comfortable", score: 2 },
      { text: "I find it very challenging", score: 1 }
    ]
  },
  {
    question: "How manageable is your available time for studying and completing schoolwork?",
    category: "time",
    options: [
      { text: "I have plenty of time", score: 5 },
      { text: "I have enough time", score: 4 },
      { text: "I can manage with proper planning", score: 3 },
      { text: "My schedule is often difficult", score: 2 },
      { text: "I have very limited study time", score: 1 }
    ]
  },
  {
    question: "How prepared are you to plan for college expenses, such as tuition, transportation, and materials?",
    category: "financial",
    options: [
      { text: "I have a clear financial plan", score: 5 },
      { text: "I have some financial support", score: 4 },
      { text: "I may need scholarships or assistance", score: 3 },
      { text: "My financial situation is uncertain", score: 2 },
      { text: "I currently have very limited financial resources", score: 1 }
    ]
  },
  {
    question: "How comfortable are you with communicating, participating in discussions, or giving presentations?",
    category: "communication",
    options: [
      { text: "Very comfortable", score: 5 },
      { text: "Comfortable", score: 4 },
      { text: "Somewhat comfortable", score: 3 },
      { text: "Not very comfortable", score: 2 },
      { text: "I find it very challenging", score: 1 }
    ]
  },
  {
    question: "How comfortable are you with solving unfamiliar problems?",
    category: "problemSolving",
    options: [
      { text: "Very comfortable", score: 5 },
      { text: "Comfortable", score: 4 },
      { text: "Somewhat comfortable", score: 3 },
      { text: "Not very comfortable", score: 2 },
      { text: "I find it very challenging", score: 1 }
    ]
  },
  {
    question: "How comfortable are you with hands-on activities, such as laboratory work, projects, or field activities?",
    category: "practical",
    options: [
      { text: "Very comfortable", score: 5 },
      { text: "Comfortable", score: 4 },
      { text: "Somewhat comfortable", score: 3 },
      { text: "Not very comfortable", score: 2 },
      { text: "I find them very challenging", score: 1 }
    ]
  }
];


const realityQuizIntro = document.querySelector(".reality-quiz-intro");
const realityQuizApp = document.getElementById("reality-quiz-app");
const realityQuizButton = document.getElementById("start-reality-quiz");


const programCatalog = [
  {
    name: "BS Nursing",
    category: "Healthcare",
    interests: ["Healthcare", "Science"],
    realityNeeds: ["academic", "learning", "communication", "practical"],
    description: "Focuses on patient care, health promotion, and medical practice."
  },
  {
    name: "BS Medical Laboratory Science",
    category: "Healthcare",
    interests: ["Science", "Healthcare"],
    realityNeeds: ["academic", "learning", "problemSolving", "practical"],
    description: "Focuses on laboratory testing and the scientific analysis of medical samples."
  },
  {
    name: "BS Physical Therapy",
    category: "Healthcare",
    interests: ["Healthcare", "Science"],
    realityNeeds: ["academic", "communication", "practical", "learning"],
    description: "Focuses on helping people improve movement and physical function."
  },
  {
    name: "Bachelor of Elementary Education",
    category: "Education",
    interests: ["Education", "Communication"],
    realityNeeds: ["learning", "communication", "practical"],
    description: "Prepares students to teach and support children in elementary education."
  },
  {
    name: "Bachelor of Secondary Education",
    category: "Education",
    interests: ["Education", "Communication"],
    realityNeeds: ["learning", "communication", "academic"],
    description: "Prepares students to teach specialized subjects at the secondary level."
  },
  {
    name: "BS Psychology",
    category: "Science",
    interests: ["Healthcare", "Education", "Science"],
    realityNeeds: ["learning", "communication", "problemSolving"],
    description: "Studies human behavior, mental processes, and psychological development."
  },
  {
    name: "BS Civil Engineering",
    category: "Engineering",
    interests: ["Engineering", "Technology"],
    realityNeeds: ["academic", "problemSolving", "practical"],
    description: "Focuses on designing and developing infrastructure and structures."
  },
  {
    name: "BS Computer Engineering",
    category: "Technology",
    interests: ["Technology", "Engineering"],
    realityNeeds: ["academic", "problemSolving", "practical"],
    description: "Combines computing, electronics, and hardware and software systems."
  },
  {
    name: "BS Information Technology",
    category: "Technology",
    interests: ["Technology", "Creativity"],
    realityNeeds: ["problemSolving", "learning", "practical"],
    description: "Focuses on software, networks, databases, and information systems."
  },
  {
    name: "BS Electrical Engineering",
    category: "Engineering",
    interests: ["Engineering", "Technology"],
    realityNeeds: ["academic", "problemSolving", "practical"],
    description: "Studies electrical systems, circuits, and power technologies."
  },
  {
    name: "BS Business Administration",
    category: "Business",
    interests: ["Business", "Communication"],
    realityNeeds: ["communication", "problemSolving", "learning"],
    description: "Covers business operations, management, and organizational planning."
  },
  {
    name: "BS Accountancy",
    category: "Business",
    interests: ["Business", "Science"],
    realityNeeds: ["academic", "learning", "problemSolving"],
    description: "Focuses on accounting, financial reporting, auditing, and taxation."
  },
  {
    name: "BS Hospitality Management",
    category: "Business",
    interests: ["Business", "Communication"],
    realityNeeds: ["communication", "practical", "learning"],
    description: "Covers hospitality operations, customer service, and tourism-related management."
  },
  {
    name: "BS Architecture",
    category: "Engineering",
    interests: ["Creativity", "Engineering"],
    realityNeeds: ["academic", "problemSolving", "practical"],
    description: "Combines creative design, technical knowledge, and planning of buildings."
  },
  {
    name: "BS Criminology",
    category: "Science",
    interests: ["Communication", "Science"],
    realityNeeds: ["learning", "communication", "problemSolving", "practical"],
    description: "Studies crime, law enforcement, public safety, and criminal justice."
  }
];

if (localStorage.getItem("realityQuizCompleted") === "true") {
  realityQuizButton.hidden = false;
  realityQuizButton.textContent = "Retake Reality Quiz";

  if (!document.getElementById("reality-quiz-status")) {
    realityQuizIntro.insertAdjacentHTML(
      "beforeend",
      '<p id="reality-quiz-status">✓ Reality Quiz Completed</p>'
    );
  }
}


let currentRealityQuestion = 0;
let realityAnswers = Array(realityQuestions.length).fill(null);

realityQuizButton?.addEventListener("click", () => {
  const interestCompleted =
    localStorage.getItem("interestQuizCompleted") === "true";

  if (!interestCompleted) {
    showToast("Please complete the Interest Quiz first.");
    interestQuizApp.scrollIntoView({ behavior: "smooth" });
    return;
  }

  currentRealityQuestion = 0;
  realityAnswers = Array(realityQuestions.length).fill(null);
  renderRealityQuiz();
  realityQuizApp.scrollIntoView({ behavior: "smooth" });
});

function renderRealityQuiz() {
  realityQuizIntro.hidden = true;

  const question = realityQuestions[currentRealityQuestion];
  const selectedAnswer = realityAnswers[currentRealityQuestion];
  const progress = ((currentRealityQuestion + 1) / realityQuestions.length) * 100;

  realityQuizApp.innerHTML = `
    <div class="panel interest-quiz-panel">
      <span class="section-kicker">REALITY ASSESSMENT</span>

      <div class="interest-progress-heading">
        <span>Question ${currentRealityQuestion + 1} of ${realityQuestions.length}</span>
        <strong>${Math.round(progress)}%</strong>
      </div>

      <div class="interest-progress">
        <div class="interest-progress-fill" style="width: ${progress}%"></div>
      </div>

      <h2>${question.question}</h2>
      <p>Select the answer that best describes your current situation.</p>

      <div class="interest-options">
        ${question.options.map((option, index) => `
          <label class="interest-option ${selectedAnswer === option.score ? "is-selected" : ""}">
            <input
              type="radio"
              name="reality-answer"
              value="${option.score}"
              ${selectedAnswer === option.score ? "checked" : ""}
            >
            <span class="interest-option-letter">${String.fromCharCode(65 + index)}</span>
            <span class="interest-option-text">${option.text}</span>
            <span class="interest-option-check">✓</span>
          </label>
        `).join("")}
      </div>

      <div class="interest-quiz-actions">
        <button
          class="button button-secondary"
          id="reality-previous"
          type="button"
          ${currentRealityQuestion === 0 ? "disabled" : ""}
        >
          Previous
        </button>

        <button
          class="button button-primary"
          id="reality-next"
          type="button"
          ${selectedAnswer === null ? "disabled" : ""}
        >
          ${currentRealityQuestion === realityQuestions.length - 1 ? "See Results" : "Next"}
        </button>
      </div>
    </div>
  `;

  realityQuizApp.querySelectorAll('input[name="reality-answer"]').forEach((input) => {
    input.addEventListener("change", () => {
      realityAnswers[currentRealityQuestion] = Number(input.value);

      realityQuizApp.querySelectorAll(".interest-option").forEach((option) => {
        option.classList.remove("is-selected");
      });

      input.closest(".interest-option").classList.add("is-selected");

      document.getElementById("reality-next").disabled = false;
    });
  });

  document.getElementById("reality-previous").addEventListener("click", () => {
    if (currentRealityQuestion > 0) {
      currentRealityQuestion--;
      renderRealityQuiz();
    }
  });

  document.getElementById("reality-next").addEventListener("click", () => {
    if (realityAnswers[currentRealityQuestion] === null) return;

    if (currentRealityQuestion < realityQuestions.length - 1) {
      currentRealityQuestion++;
      renderRealityQuiz();
    } else {
      calculateRealityResults();
    }
  });
}

function calculateRealityResults() {
  const totalQuestions = realityQuestions.length;

  const academicQuestions = realityQuestions.filter(
    (question) => question.category === "academic"
  );

  const academicTotal = academicQuestions.reduce((total, question) => {
    const questionIndex = realityQuestions.indexOf(question);
    return total + realityAnswers[questionIndex];
  }, 0);

  const academicMaximum = academicQuestions.length * 5;

  const results = realityQuestions.map((question, index) => ({
    question: question.question,
    category: question.category,
    score: realityAnswers[index]
  }));

  const supportNeeds = results
    .filter((item) => item.category !== "financial" && item.score <= 2)
    .map((item) => item.category);

  const financialScore = realityAnswers[
    realityQuestions.findIndex((question) => question.category === "financial")
  ];

  const timeScore = realityAnswers[
    realityQuestions.findIndex((question) => question.category === "time")
  ];

  const summary = {
    totalQuestions,
    academicPercentage: Math.round(
      (academicTotal / academicMaximum) * 100
    ),
    supportNeeds,
    financialSupportNeeded: financialScore <= 3,
    timeSupportNeeded: timeScore <= 2,
    answers: results
  };

  localStorage.setItem(
    "programCompassRealityResults",
    JSON.stringify(summary)
  );
localStorage.setItem("realityQuizCompleted", "true");

currentAssessmentAttemptId = Date.now().toString();

showRealityResults(summary);
}

function renderInterestQuestion() {
  const question = interestQuestions[currentInterestQuestion];
  const questionNumber = currentInterestQuestion + 1;
  const progress = (questionNumber / interestQuestions.length) * 100;

  interestQuizApp.innerHTML = `
    <form id="interest-quiz-form" class="panel interest-quiz-panel">
      <div class="panel-heading">
        <div>
          <small>INTEREST ASSESSMENT</small>
          <h2>Discover what interests you</h2>
        </div>
        <strong>${questionNumber} / ${interestQuestions.length}</strong>
      </div>

      <div class="interest-quiz-progress">
        <div class="interest-quiz-progress-fill"
             style="width: ${progress}%"></div>
      </div>

      <div class="interest-question-content">
        <p class="interest-question-count">
          QUESTION ${questionNumber} OF ${interestQuestions.length}
        </p>

        <h3>${question.question}</h3>

        <p class="interest-question-hint">
          Choose the option that interests you the most.
        </p>

        <div class="interest-options">
          ${question.options.map((option, index) => `
            <label class="interest-option ${
              interestAnswers[currentInterestQuestion] === option[1]
                ? "is-selected"
                : ""
            }">
              <input
                type="radio"
                name="interest-answer"
                value="${option[1]}"
                ${interestAnswers[currentInterestQuestion] === option[1]
                  ? "checked"
                  : ""}
                required
              >

              <span class="interest-option-letter">
                ${String.fromCharCode(65 + index)}
              </span>

              <span class="interest-option-text">${option[0]}</span>

              <span class="interest-option-check">
                ✓
              </span>
            </label>
          `).join("")}
        </div>
      </div>

      <div class="interest-quiz-navigation">
        <button
          class="button button-secondary"
          id="interest-previous"
          type="button"
          ${currentInterestQuestion === 0 ? "disabled" : ""}
        >
          ← Previous
        </button>

        <button
          class="button button-primary"
          id="interest-next"
          type="submit"
          ${interestAnswers[currentInterestQuestion] ? "" : "disabled"}
        >
          ${currentInterestQuestion === interestQuestions.length - 1
            ? "See My Results →"
            : "Next Question →"}
        </button>
      </div>
    </form>
  `;

  const form = document.getElementById("interest-quiz-form");

  form.addEventListener("change", (event) => {
    if (event.target.name === "interest-answer") {
      interestAnswers[currentInterestQuestion] = event.target.value;

      form.querySelectorAll(".interest-option").forEach((option) => {
        const isSelected = option.querySelector("input").checked;
        option.classList.toggle("is-selected", isSelected);
      });

      document.getElementById("interest-next").disabled = false;
    }
  });

  document.getElementById("interest-previous")
    .addEventListener("click", () => {
      if (currentInterestQuestion > 0) {
        currentInterestQuestion--;
        renderInterestQuestion();
      }
    });

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    if (!interestAnswers[currentInterestQuestion]) {
      showToast("Please select an answer first.");
      return;
    }

    if (currentInterestQuestion < interestQuestions.length - 1) {
      currentInterestQuestion++;
      renderInterestQuestion();
    } else {
      calculateInterestResults();
    }
  });
}

function showRealityResults(summary) {
  const categoryNames = {
    academic: "Academic subjects",
    learning: "Memorization and learning",
    time: "Study time",
    financial: "Financial preparation",
    communication: "Communication",
    problemSolving: "Problem-solving",
    practical: "Hands-on activities"
  };

  const comfortableAreas = summary.answers.filter(
    (item) => item.score >= 4 && item.category !== "financial" && item.category !== "time"
  );

  const challengingAreas = summary.answers.filter(
    (item) => item.score <= 2 && item.category !== "financial" && item.category !== "time"
  );

  const comfortableHTML = comfortableAreas.length
    ? comfortableAreas.map((item) => `
        <li>${categoryNames[item.category]}</li>
      `).join("")
    : "<li>You may still be exploring your strengths.</li>";

  const challengingHTML = challengingAreas.length
    ? challengingAreas.map((item) => `
        <li>${categoryNames[item.category]}</li>
      `).join("")
    : "<li>No major challenges were identified from your responses.</li>";

  realityQuizApp.innerHTML = `
    <div class="panel reality-results">
      <span class="section-kicker">YOUR REALITY ASSESSMENT</span>
      <h2>Your Reality Quiz Results</h2>

      <p class="interest-results-intro">
        Your answers provide a snapshot of how comfortable you currently
        feel with different college-related demands. These results are
        meant to help you prepare, not limit your choices.
      </p>

      <div class="top-interest-card">
        <span class="top-interest-label">ACADEMIC COMFORT</span>
        <div class="top-interest-percentage">
          ${summary.academicPercentage}%
        </div>
        <p>
          Based on your responses about mathematics and science.
          This is your self-reported comfort level, not a measure
          of your ability or chance of succeeding.
        </p>
      </div>

      <div class="interest-results-note">
        <h3>Areas You Feel Comfortable With</h3>
        <ul>
          ${comfortableHTML}
        </ul>
      </div>

      <div class="interest-results-note">
        <h3>Potential Challenges</h3>
        <ul>
          ${challengingHTML}
        </ul>
        <p>
          These areas may benefit from extra practice, preparation,
          or guidance.
        </p>
      </div>

      <div class="interest-results-note">
        <h3>Time and Financial Planning</h3>
        <p>
          <strong>Study time:</strong>
          ${summary.timeSupportNeeded
            ? "You may benefit from a study schedule or additional time-management support."
            : "Your current study schedule appears manageable based on your answer."}
        </p>
        <p>
          <strong>Financial preparation:</strong>
          ${summary.financialSupportNeeded
            ? "Consider exploring scholarships, financial assistance, and affordable college options."
            : "You indicated that you have some financial preparation or support available."}
        </p>
      </div>

      <div class="interest-results-note">
        <h3>What Should You Do Next?</h3>
        <p>
          Use these results to identify what you can prepare for.
          You can improve your skills, seek guidance, explore scholarships,
          and learn more about the requirements of different college programs.
          A challenging area does not mean you cannot pursue a program.
        </p>
      </div>

      <button
        class="button button-secondary"
        id="retake-reality-quiz"
        type="button"
      >
        Retake Reality Quiz
      </button>
    </div>
  `;

  document.getElementById("retake-reality-quiz")
    .addEventListener("click", retakeRealityQuiz);
    generateProgramRecommendations();
}


function generateProgramRecommendations() {
  const recommendationsContainer = document.getElementById(
    "program-recommendations"
  );

  const interestResults = JSON.parse(
    localStorage.getItem("programCompassInterestResults") || "null"
  );

  const realityResults = JSON.parse(
    localStorage.getItem("programCompassRealityResults") || "null"
  );

  if (!recommendationsContainer || !interestResults || !realityResults) {
    return;
  }

  const interestScores = {};

  interestResults.forEach((item) => {
    interestScores[item.category] = item.percentage;
  });

  const realityScores = {};

  realityResults.answers.forEach((item) => {
    realityScores[item.category] = item.score;
  });

  const categoryNames = {
    academic: "Academic subjects",
    learning: "Memorization and learning",
    communication: "Communication",
    problemSolving: "Problem-solving",
    practical: "Hands-on activities"
  };

  const rankedPrograms = programCatalog.map((program) => {
    const matchedInterests = program.interests.filter(
      (interest) => interestScores[interest] !== undefined
    );

    const interestMatch = matchedInterests.reduce(
      (total, interest) => total + interestScores[interest],
      0
    );

    const realityValues = program.realityNeeds
      .filter((need) => realityScores[need] !== undefined)
      .map((need) => realityScores[need]);

    const realityFit = realityValues.length
      ? (realityValues.reduce((total, score) => total + score, 0) /
          (realityValues.length * 5)) * 100
      : 0;

    const overallScore =
      (interestMatch * 50 + realityFit * 30) / 80;

    const preparationAreas = program.realityNeeds
      .filter((need) => realityScores[need] <= 2)
      .map((need) => categoryNames[need] || need);

    return {
      ...program,
      matchedInterests,
      interestMatch: Math.round(interestMatch),
      realityFit: Math.round(realityFit),
      overallScore: Math.round(overallScore),
      preparationAreas
    };
  });

  rankedPrograms.sort(
    (a, b) => b.overallScore - a.overallScore
  );

  const topPrograms = rankedPrograms.slice(0, 5);
    saveAssessmentHistory(
  interestResults,
  realityResults,
  topPrograms
);

  recommendationsContainer.innerHTML = `
    <div class="panel">
      <span class="section-kicker">YOUR COURSE MATCHES</span>
      <h2>Your Initial Program Recommendations</h2>
      <p>
        These programs are ranked using your Interest Quiz and
        Reality Quiz responses. Explore them as possible options,
        not final decisions.
      </p>
    </div>

    <div class="recommendation-list">
      ${topPrograms.map((program, index) => `
        <article class="panel program-recommendation-card">
          <span class="section-kicker">
            RECOMMENDATION #${index + 1}
          </span>

          <h3>${program.name}</h3>
<p>${program.description}</p>

<button
  class="button button-secondary save-program-button"
  type="button"
  data-save-program="${program.name}"
>
  ☆ Save Program
</button>

          <div class="recommendation-scores">
            <p>
              <strong>Overall Score:</strong>
              ${program.overallScore}%
            </p>
            <p>
              <strong>Interest Match:</strong>
              ${program.interestMatch}%
            </p>
            <p>
              <strong>Reality Fit:</strong>
              ${program.realityFit}%
            </p>
          </div>

          <div class="interest-results-note">
            <h4>Interest Match</h4>
            <p>
              ${
                program.matchedInterests.length
                  ? program.matchedInterests.join(", ")
                  : "No direct interest category match was found."
              }
            </p>
          </div>

          <div class="interest-results-note">
            <h4>Things to Prepare For</h4>
            <p>
              ${
                program.preparationAreas.length
                  ? program.preparationAreas.join(", ")
                  : "You did not report low comfort in the areas mapped to this program."
              }
            </p>
          </div>

          <div class="interest-results-note">
            <h4>Why Was This Program Recommended?</h4>
            <p>
              This program was recommended because it connects with
              your interests in
              ${
                program.matchedInterests.length
                  ? program.matchedInterests.join(" and ")
                  : "several areas in the program catalog"
              }.
              It received an Interest Match of ${program.interestMatch}%
              and a Reality Fit of ${program.realityFit}% based on
              the areas mapped to this program.
            </p>
          </div>
        </article>
      `).join("")}
    </div>
  `;

  recommendationsContainer.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

function retakeRealityQuiz() {
  currentRealityQuestion = 0;
  realityAnswers = Array(realityQuestions.length).fill(null);

  realityQuizApp.innerHTML = "";
  realityQuizIntro.hidden = true;

  renderRealityQuiz();

  realityQuizApp.scrollIntoView({ behavior: "smooth" });
}


function calculateInterestResults() {
  const scores = {};
  const opportunities = {};

  Object.keys(interestCategories).forEach((category) => {
    scores[category] = 0;
    opportunities[category] = 0;
  });

  interestQuestions.forEach((question) => {
    question.options.forEach((option) => {
      opportunities[option[1]]++;
    });
  });

  interestAnswers.forEach((selectedCategory) => {
    if (scores[selectedCategory] !== undefined) {
      scores[selectedCategory]++;
    }
  });

  const adjustedScores = Object.keys(interestCategories).map((category) => ({
    category,
    score: scores[category],
    rate: scores[category] / opportunities[category]
  }));

  const totalRate = adjustedScores.reduce(
    (total, item) => total + item.rate,
    0
  );

  const results = adjustedScores
    .map((item) => ({
      category: interestCategories[item.category],
      score: item.score,
      percentage: totalRate > 0
        ? Math.round((item.rate / totalRate) * 100)
        : 0
    }))
    .sort((a, b) => b.percentage - a.percentage);

  localStorage.setItem(
    "programCompassInterestResults",
    JSON.stringify(results)
  );

localStorage.setItem("interestQuizCompleted", "true");

document.getElementById("interest-quiz-status").hidden = false;

const interestButton = document.getElementById("start-interest-quiz");
interestButton.hidden = false;
interestButton.textContent = "Retake Interest Quiz";

interestQuizApp.innerHTML = "";

realityQuizIntro.hidden = true;
currentRealityQuestion = 0;
realityAnswers = Array(realityQuestions.length).fill(null);

renderRealityQuiz();
realityQuizApp.scrollIntoView({ behavior: "smooth" });
}

function showInterestResults(results) {
  const rankedResults = [...results].sort(
    (a, b) => b.percentage - a.percentage
  );

  const topInterest = rankedResults[0];

  interestQuizApp.innerHTML = `
    <div class="panel interest-results">

      <span class="section-kicker">YOUR INTEREST PROFILE</span>

      <h2>Your Interest Results</h2>

      <p class="interest-results-intro">
        Based on your answers, here are the areas that currently match
        your interests. Use these results as a guide when exploring
        possible college programs.
      </p>

      <div class="top-interest-card">
        <span class="top-interest-label">YOUR TOP INTEREST</span>
        <h3>${topInterest.category}</h3>
        <div class="top-interest-percentage">
          ${topInterest.percentage}%
        </div>
        <p>
          This is the category that received the highest score
          from your answers.
        </p>
      </div>

      <h3 class="interest-ranking-title">Your Interest Rankings</h3>

      <div class="interest-ranking-list">
        ${rankedResults.map((result, index) => `
          <div class="interest-result-item ${index === 0 ? "top-ranked" : ""}">

            <div class="interest-result-heading">
              <div class="interest-result-name">
                <span class="interest-rank">${index + 1}</span>
                <strong>${result.category}</strong>
              </div>

              <strong>${result.percentage}%</strong>
            </div>

            <div class="interest-progress">
              <div
                class="interest-progress-fill"
                style="width: ${result.percentage}%"
              ></div>
            </div>

          </div>
        `).join("")}
      </div>

      <div class="interest-results-note">
        <strong>What do these results mean?</strong>
        <p>
          Your results show which topics and activities attracted
          your interest. A lower percentage does not mean you are
          incapable of pursuing that field. Explore your top interests,
          compare them with your abilities and circumstances, and try
          beginner activities before making a decision.
        </p>
      </div>

     <button class="button button-primary" id="continue-to-reality-quiz" type="button">
  Continue to Reality Quiz →
</button>

<button class="button button-secondary" id="retake-interest-quiz" type="button">
  Retake Quiz
</button>

    </div>
  `;

  document.getElementById("retake-interest-quiz")
    .addEventListener("click", renderInterestQuiz);document.getElementById("continue-to-reality-quiz")
  .addEventListener("click", () => {
    currentRealityQuestion = 0;
    realityAnswers = Array(realityQuestions.length).fill(null);

    realityQuizIntro.hidden = true;
    renderRealityQuiz();

    realityQuizApp.scrollIntoView({ behavior: "smooth" });
  });
}


const registerForm = document.getElementById("register-form");

registerForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const firstName = document.getElementById("register-first-name").value.trim();
  const lastName = document.getElementById("register-last-name").value.trim();
  const email = document.getElementById("register-email").value.trim();
  const password = document.getElementById("register-password").value;

  const submitButton = registerForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  submitButton.textContent = "Creating account...";

  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          first_name: firstName,
          last_name: lastName
        }
      }
    });

    if (error) throw error;

    if (data.session) {
      showToast("Account created! Let’s complete your profile.");
      window.location.hash = "#profile";
    } else {
      showToast("Account created! Please check your email to confirm your account.");
    }

  } catch (error) {
    showToast(error.message);
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Create account";
  }
});

const loginForm = document.getElementById("login-form");

loginForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  const submitButton = loginForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  submitButton.textContent = "Logging in...";

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    currentSession = data.session;

    if (isProfileComplete(data.user)) {
      showToast("Login successful!");
      window.location.hash = "#dashboard";
    } else {
      showToast("Welcome back! Please complete your profile.");
      window.location.hash = "#profile";
    }

  } catch (error) {
    showToast(error.message);
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Log in";
  }
});


const profileForm = document.getElementById("profile-form");

profileForm?.addEventListener("input", () => {
  profileForm.dataset.dirty = "1";
});

function isProfileComplete(user) {
  const m = user?.user_metadata || {};
  return !!(m.first_name && m.last_name && m.grade_level && m.strand);
}

function renderProfile() {
  const user = currentSession?.user;
  if (!user || !profileForm) return;

  const m = user.user_metadata || {};
  const fields = [m.first_name, m.last_name, m.grade_level, m.strand];
  const percent = Math.round((fields.filter(Boolean).length / fields.length) * 100);
  const fullName = [m.first_name, m.last_name].filter(Boolean).join(" ");
  const initials = ((m.first_name || "")[0] || "") + ((m.last_name || "")[0] || "");

  // Don't overwrite what the student is currently typing
  if (!profileForm.dataset.dirty) {
    document.getElementById("profile-first-name").value = m.first_name || "";
    document.getElementById("profile-last-name").value = m.last_name || "";
    document.getElementById("profile-grade").value = m.grade_level || "";
    document.getElementById("profile-strand").value = m.strand || "";
  }

  document.getElementById("profile-avatar").textContent = (initials || user.email?.[0] || "?").toUpperCase();
  document.getElementById("profile-name").textContent = fullName || "Your name";
  document.getElementById("profile-sub").textContent =
    m.grade_level && m.strand ? `${m.grade_level} · ${m.strand}` : "Add your grade level and strand";
  document.getElementById("profile-email").textContent = user.email || "";
  document.getElementById("profile-completion-percent").textContent = `${percent}%`;
  document.getElementById("profile-completion-bar").style.width = `${percent}%`;
  document.getElementById("profile-onboarding").hidden = isProfileComplete(user);

  // Dashboard progress: account (25) + profile (50) + explored interests (25)
  const profileDone = isProfileComplete(user);
  const exploreDone = !!localStorage.getItem("programCompassInterestResults");
  const total = 25 + (profileDone ? 50 : 0) + (exploreDone ? 25 : 0);
  document.getElementById("dashboard-progress-percent").textContent = `${total}%`;
  document.getElementById("dashboard-progress-bar").style.width = `${total}%`;

  const stepProfile = document.getElementById("step-profile");
  stepProfile.classList.toggle("done", profileDone);
  stepProfile.querySelector("span").textContent = profileDone ? "✓" : "2";
  const stepExplore = document.getElementById("step-explore");
  stepExplore.classList.toggle("done", exploreDone);
  stepExplore.querySelector("span").textContent = exploreDone ? "✓" : "3";
}

profileForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!currentSession) {
    showToast("Please log in first.");
    return;
  }

  const firstName = document.getElementById("profile-first-name").value.trim();
  const lastName = document.getElementById("profile-last-name").value.trim();
  const grade = document.getElementById("profile-grade").value;
  const strand = document.getElementById("profile-strand").value;

  const submitButton = profileForm.querySelector('button[type="submit"]');
  const wasComplete = isProfileComplete(currentSession.user);

  submitButton.disabled = true;
  submitButton.textContent = "Saving...";

  try {
    const { data, error } = await supabase.auth.updateUser({
      data: {
        first_name: firstName,
        last_name: lastName,
        grade_level: grade,
        strand: strand
      }
    });

    if (error) throw error;

    currentSession.user = data.user;
    profileForm.dataset.dirty = "";
    updateAuthUI();

    if (!wasComplete && isProfileComplete(data.user)) {
      showToast("Profile complete! Welcome to your dashboard.");
      window.location.hash = "#dashboard";
    } else {
      showToast("Your profile has been saved successfully!");
    }

  } catch (error) {
    showToast(error.message);
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Save changes";
  }
});


function updateAuthUI() {
  const isLoggedIn = !!currentSession;

  const loginLinks = document.querySelectorAll(
    '.login-link, .mobile-auth a[href="#login"]'
  );

  const signupLinks = document.querySelectorAll(
    '.header-signup, .mobile-auth a[href="#register"]'
  );

  loginLinks.forEach((link) => {
    link.hidden = isLoggedIn;
  });

  signupLinks.forEach((link) => {
    link.hidden = isLoggedIn;
  });

  const logoutButton = document.getElementById("logout-button");

  if (logoutButton) {
    logoutButton.hidden = !isLoggedIn;
  }

  const firstName =
    currentSession?.user?.user_metadata?.first_name || "Student";

  const greeting = document.getElementById("dashboard-greeting");

  if (greeting) {
    greeting.textContent = `Good day, ${firstName}!`;
  }

  renderProfile();
}

supabase.auth.onAuthStateChange((event, session) => {
  currentSession = session;
  updateAuthUI();
loadSavedPrograms();
      loadAssessmentHistory();
    
  if (event === "SIGNED_OUT") {
    window.location.hash = "#home";
    showToast("You have logged out successfully.");
  }
});

supabase.auth.getSession().then(({ data, error }) => {
  if (error) {
    showToast("Unable to check your login session.");
    return;
  }

  currentSession = data.session;
updateAuthUI();
showPage();
loadSavedPrograms();
    loadAssessmentHistory();
});

document.getElementById("logout-button")?.addEventListener("click", async () => {
  const button = document.getElementById("logout-button");

  button.disabled = true;

  const { error } = await supabase.auth.signOut();

  button.disabled = false;

  if (error) {
    showToast(error.message);
  }
});

const savedInterestResults = localStorage.getItem(
  "programCompassInterestResults"
);

const savedRealityResults = localStorage.getItem(
  "programCompassRealityResults"
);

if (savedInterestResults && savedRealityResults) {
  const savedSummary = JSON.parse(savedRealityResults);

  realityQuizIntro.hidden = true;
  showRealityResults(savedSummary);
}
