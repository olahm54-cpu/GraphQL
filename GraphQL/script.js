const loginScreen = document.getElementById("login-screen");
const dashboardScreen = document.getElementById("dashboard-screen");
const loginForm = document.getElementById("login-form");
const loginBtn = document.getElementById("login-btn");
const logoutBtn = document.getElementById("logout-btn");
const errorMessage = document.getElementById("error-message");
const tokenPreview = document.getElementById("token-preview");
const welcomeTitle = document.getElementById("welcome-title");
const userInfo = document.getElementById("user-info");
const totalXpElement = document.getElementById("total-xp");
const xpCountElement = document.getElementById("xp-count");
const xpChart = document.getElementById("xp-chart");
const skillsList = document.getElementById("skills-list");
const lastActivityDate = document.getElementById("last-activity-date");
const lastActivityName = document.getElementById("last-activity-name");
const projectRatioChart = document.getElementById("project-ratio-chart");

function showLogin() {
  loginScreen.classList.remove("hidden");
  dashboardScreen.classList.add("hidden");
}

function calculateTotalXP(transactions) {
  return transactions.reduce((sum, transaction) => {
    return sum + transaction.amount;
  }, 0);
}


async function showDashboard(token) {
  loginScreen.classList.add("hidden");
  dashboardScreen.classList.remove("hidden");
  tokenPreview.textContent = getTokenPreview(token);

  welcomeTitle.textContent = "Loading profile...";
  userInfo.textContent = "Fetching your user data from GraphQL...";

  try {
 const userData = await graphqlRequest(USER_QUERY);
const user = userData.user[0];

welcomeTitle.textContent = `Welcome, ${user.login} `;
userInfo.textContent = `User ID: ${user.id}`;

const xpData = await graphqlRequest(XP_QUERY);
const transactions = xpData.transaction;
console.table(transactions.map(tx => ({
  amount: tx.amount,
  path: tx.path,
  createdAt: tx.createdAt
})));


const platformXPTransactions = transactions.filter(isPlatformTotalXP);
const totalXP = calculateTotalXP(platformXPTransactions);

totalXpElement.textContent = formatXP(totalXP);
xpCountElement.textContent = platformXPTransactions.length;
const projectXPTransactions = transactions.filter(isMainProject);
const projects = groupXPByProject(projectXPTransactions);
const skillsData = await graphqlRequest(SKILLS_QUERY);
const topSkills = getTopSkills(skillsData.transaction);

renderSkills(topSkills);

console.table(topSkills.map(skill => ({
  type: skill.type,
  amount: skill.amount,
  path: skill.path
})));

drawXPBarChart(projects);
  } catch (error) {
    console.error(error);
    welcomeTitle.textContent = "Logged in, but profile failed to load";
    userInfo.textContent = "The JWT worked, but the GraphQL request had an issue.";
  }
  const projectStatusData = await graphqlRequest(PROJECT_STATUS_QUERY);

const projectStatuses = getLatestProjectStatuses(projectStatusData.progress);
const passFailData = countProjectPassFail(projectStatuses);

drawProjectRatioDonutChart(passFailData);

console.table(projectStatuses.map(project => ({
  path: project.path,
  grade: project.grade,
  status: project.grade >= 1 ? "PASS" : "FAIL",
  updatedAt: project.updatedAt,
})));
  const lastActivityData = await graphqlRequest(LAST_ACTIVITY_QUERY);
const lastActivity = getLastActivity(lastActivityData);

if (lastActivity) {
  lastActivityDate.textContent = formatDate(lastActivity.date);
  lastActivityName.textContent = getNameFromPath(lastActivity.path);
} else {
  lastActivityDate.textContent = "Not found";
  lastActivityName.textContent = "No activity found";
}
}
function showError(message) {
  errorMessage.textContent = message;
  errorMessage.classList.remove("hidden");
}

function clearError() {
  errorMessage.textContent = "";
  errorMessage.classList.add("hidden");
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearError();

  const identifier = document.getElementById("identifier").value.trim();
  const password = document.getElementById("password").value;

  if (!identifier || !password) {
    showError("Please enter your username/email and password.");
    return;
  }

  try {
    loginBtn.disabled = true;
    loginBtn.textContent = "Logging in...";

    const token = await login(identifier, password);
    showDashboard(token);
  } catch (error) {
    console.error(error);
    showError("Login failed. Check your username/email and password.");
  } finally {
    loginBtn.disabled = false;
    loginBtn.textContent = "Login";
  }
});

logoutBtn.addEventListener("click", () => {
  removeToken();
  showLogin();
});

// If token already exists, show dashboard directly.
const existingToken = getToken();

if (existingToken) {
  showDashboard(existingToken);
} else {
  showLogin();
}

function isPlatformTotalXP(transaction) {
  const path = transaction.path;

  // Split path:
  const parts = path.split("/").filter(Boolean);

  const isTopLevelModuleProject =
    parts[0] === "bahrain" &&
    parts[1] === "bh-module" &&
    parts.length === 3;

  const isNormalModuleCheckpoint =
    path.startsWith("/bahrain/bh-module/checkpoint/");

  return isTopLevelModuleProject || isNormalModuleCheckpoint;
}

function formatXP(amount) {
  if (amount >= 1000) {
    return `${Math.round(amount / 1000)}kB`;
  }

  return `${amount}B`;
}

function getProjectName(path) {
  const parts = path.split("/").filter(Boolean);
  return parts[parts.length - 1];
}

function isMainProject(transaction) {
  const parts = transaction.path.split("/").filter(Boolean);

  return (
    parts[0] === "bahrain" &&
    parts[1] === "bh-module" &&
    parts.length === 3 &&
    !transaction.path.includes("checkpoint")
  );
}

function formatProjectName(name) {
  return name
    .split("-")
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function groupXPByProject(transactions) {
  const grouped = {};

  transactions.forEach(transaction => {
    const projectName = getProjectName(transaction.path);

    if (!grouped[projectName]) {
      grouped[projectName] = 0;
    }

    grouped[projectName] += transaction.amount;
  });

  return Object.entries(grouped)
    .map(([name, amount]) => ({
      name,
      amount,
    }))
    .sort((a, b) => b.amount - a.amount);
  }
function drawXPBarChart(projects) {
  if (!projects.length) {
    xpChart.innerHTML = "<p class='muted'>No project XP found.</p>";
    return;
  }

  const visibleProjects = projects.slice(0, 10);
  const chartWidth = 980;
  const rowHeight = 28;
  const gap = 8;
  const leftPadding = 210;
  const rightPadding = 82;
  const topPadding = 28;
  const bottomPadding = 46;
  const chartHeight = topPadding + visibleProjects.length * (rowHeight + gap) + bottomPadding;

  const maxXP = Math.max(...visibleProjects.map(project => project.amount));
  const maxBarWidth = chartWidth - leftPadding - rightPadding;
  const axisMax = Math.ceil(maxXP / 25000) * 25000;
  const ticks = 6;

  let svg = `
    <svg viewBox="0 0 ${chartWidth} ${chartHeight}" role="img" aria-label="XP by project bar chart">
  `;

  for (let i = 0; i <= ticks; i++) {
    const tickValue = (axisMax / ticks) * i;
    const x = leftPadding + (tickValue / axisMax) * maxBarWidth;

    svg += `
      <line x1="${x}" y1="${topPadding - 8}" x2="${x}" y2="${chartHeight - bottomPadding + 8}" class="grid-line" />
      <text x="${x}" y="${chartHeight - 18}" text-anchor="middle" class="axis-label">${formatXP(tickValue)}</text>
    `;
  }

  visibleProjects.forEach((project, index) => {
    const y = topPadding + index * (rowHeight + gap);
    const barWidth = (project.amount / axisMax) * maxBarWidth;
    const label = formatProjectName(project.name);
    const value = formatXP(project.amount);

    svg += `
      <text x="0" y="${y + 18}" class="bar-label">${label}</text>
      <rect x="${leftPadding}" y="${y + 5}" width="${barWidth}" height="12" rx="2" class="xp-bar"></rect>
      <text x="${leftPadding + barWidth + 12}" y="${y + 18}" class="bar-value">${value}</text>
    `;
  });

  svg += `
     
    </svg>
  `;

  xpChart.innerHTML = svg;
}

function formatSkillName(type) {
  return type
    .replace("skill_", "")
    .split("-")
    .join(" ")
    .split("_")
    .join(" ")
    .replace(/\b\w/g, letter => letter.toUpperCase());
}

function getTopSkills(skillTransactions) {
  const skillsMap = {};

  skillTransactions.forEach(skill => {
    const type = skill.type;

    // Keep the highest amount for each skill type
    if (!skillsMap[type] || skill.amount > skillsMap[type].amount) {
      skillsMap[type] = skill;
    }
  });

  return Object.values(skillsMap)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 6);
}

function renderSkills(skills) {
  if (!skills.length) {
    skillsList.innerHTML = "<p class='muted'>No skills found.</p>";
    return;
  }

  const radarSkills = skills.slice(0, 6);

  if (radarSkills.length < 3) {
    skillsList.innerHTML = "<p class='muted'>Need at least 3 skills for radar chart.</p>";
    return;
  }

  const size = 420;
  const center = size / 2;
  const maxRadius = 130;
  const levels = 4;

  // If skills are percentages, max is 100.
  // If API gives bigger values, this still normalizes safely.
  const maxValue = Math.max(100, ...radarSkills.map(skill => skill.amount));

  function getPoint(index, value) {
    const angle = (Math.PI * 2 * index) / radarSkills.length - Math.PI / 2;
    const radius = (value / maxValue) * maxRadius;

    return {
      x: center + Math.cos(angle) * radius,
      y: center + Math.sin(angle) * radius,
    };
  }

  function getAxisPoint(index, radius = maxRadius) {
    const angle = (Math.PI * 2 * index) / radarSkills.length - Math.PI / 2;

    return {
      x: center + Math.cos(angle) * radius,
      y: center + Math.sin(angle) * radius,
    };
  }

  function getLabelPoint(index) {
    return getAxisPoint(index, maxRadius + 34);
  }

  const skillPoints = radarSkills
    .map((skill, index) => {
      const cappedValue = Math.min(skill.amount, maxValue);
      const point = getPoint(index, cappedValue);
      return `${point.x},${point.y}`;
    })
    .join(" ");

  let svg = `
    <svg
      viewBox="0 0 ${size} ${size}"
      role="img"
      aria-label="Top skills radar chart"
    >
      
  `;

  // Background web levels
  for (let level = 1; level <= levels; level++) {
    const radius = (maxRadius / levels) * level;

    const levelPoints = radarSkills
      .map((_, index) => {
        const point = getAxisPoint(index, radius);
        return `${point.x},${point.y}`;
      })
      .join(" ");

    svg += `
      <polygon
        points="${levelPoints}"
        class="radar-grid"
      />
    `;
  }

  // Axis lines and labels
  radarSkills.forEach((skill, index) => {
    const axisPoint = getAxisPoint(index);
    const labelPoint = getLabelPoint(index);
    const skillName = formatSkillName(skill.type);
    const skillValue = Math.round(skill.amount);

    svg += `
      <line
        x1="${center}"
        y1="${center}"
        x2="${axisPoint.x}"
        y2="${axisPoint.y}"
        class="radar-axis"
      />

      <text
        x="${labelPoint.x}"
        y="${labelPoint.y}"
        text-anchor="middle"
        dominant-baseline="middle"
        class="radar-label"
      >
        ${skillName}
      </text>

      <text
        x="${labelPoint.x}"
        y="${labelPoint.y + 15}"
        text-anchor="middle"
        dominant-baseline="middle"
        class="radar-value"
      >
        ${skillValue}%
      </text>
    `;
  });

  // Main skill shape
  svg += `
      <polygon
        points="${skillPoints}"
        class="radar-shape"
      />
  `;

  // Dots
  radarSkills.forEach((skill, index) => {
    const cappedValue = Math.min(skill.amount, maxValue);
    const point = getPoint(index, cappedValue);

    svg += `
      <circle
        cx="${point.x}"
        cy="${point.y}"
        r="4"
        class="radar-dot"
      />
    `;
  });

  svg += `</svg>`;

  skillsList.innerHTML = svg;
}


function formatDate(dateString) {
  if (!dateString) return "Not found";

  const date = new Date(dateString);

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getNameFromPath(path) {
  if (!path) return "Unknown activity";

  const parts = path.split("/").filter(Boolean);
  const lastPart = parts[parts.length - 1];

  return lastPart
    .split("-")
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function getLastActivity(lastActivityData) {
  const latestTransaction = lastActivityData.transaction[0];
  const latestProgress = lastActivityData.progress[0];

  const transactionDate = latestTransaction
    ? new Date(latestTransaction.createdAt)
    : null;

  const progressDate = latestProgress
    ? new Date(latestProgress.updatedAt)
    : null;

  if (!transactionDate && !progressDate) return null;

  if (transactionDate && (!progressDate || transactionDate > progressDate)) {
    return {
      date: latestTransaction.createdAt,
      path: latestTransaction.path,
      source: "transaction",
    };
  }

  return {
    date: latestProgress.updatedAt,
    path: latestProgress.path,
    source: "progress",
  };
}

function isMainProjectProgress(item) {
  const parts = item.path.split("/").filter(Boolean);

  const isTopLevelModuleProject =
    parts[0] === "bahrain" &&
    parts[1] === "bh-module" &&
    parts.length === 3;

  const isNotCheckpoint = !item.path.includes("/checkpoint");
  const isNotPiscineJS = !item.path.includes("/piscine-js");

  return isTopLevelModuleProject && isNotCheckpoint && isNotPiscineJS;
}

function getLatestProjectStatuses(progressItems) {
  const latestByPath = {};

  progressItems.forEach(item => {
    if (!isMainProjectProgress(item)) return;

    const existing = latestByPath[item.path];

    if (!existing) {
      latestByPath[item.path] = item;
      return;
    }

    const existingDate = new Date(existing.updatedAt || existing.createdAt);
    const currentDate = new Date(item.updatedAt || item.createdAt);

    if (currentDate > existingDate) {
      latestByPath[item.path] = item;
    }
  });

  return Object.values(latestByPath);
}

function countProjectPassFail(projectStatuses) {
  let pass = 0;
  let fail = 0;

  projectStatuses.forEach(project => {
    if (project.grade >= 1) {
      pass++;
    } else {
      fail++;
    }
  });

  return { pass, fail };
}
function describeArc(cx, cy, radius, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, radius, endAngle);
  const end = polarToCartesian(cx, cy, radius, startAngle);

  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";

  return [
    "M", start.x, start.y,
    "A", radius, radius, 0, largeArcFlag, 0, end.x, end.y
  ].join(" ");
}

function polarToCartesian(cx, cy, radius, angleInDegrees) {
  const angleInRadians = (angleInDegrees - 90) * Math.PI / 180;

  return {
    x: cx + radius * Math.cos(angleInRadians),
    y: cy + radius * Math.sin(angleInRadians),
  };
}

// function drawProjectRatioDonutChart(passFailData) {
//   const { pass, fail } = passFailData;
//   const total = pass + fail;

//   if (total === 0) {
//     projectRatioChart.innerHTML = "<p class='muted'>No project status found.</p>";
//     return;
//   }

//   const passPercentage = Math.round((pass / total) * 100);
//   const failPercentage = Math.round((fail / total) * 100);

//   const size = 320;
//   const cx = 160;
//   const cy = 160;
//   const radius = 95;
//   const strokeWidth = 26;

//   const passAngle = (pass / total) * 360;
//   const failAngle = (fail / total) * 360;

//   const passArc = describeArc(cx, cy, radius, 0, passAngle);
//   const failArc = describeArc(cx, cy, radius, passAngle, passAngle + failAngle);

//   const svg = `
//     <svg
//       viewBox="0 0 ${size} ${size}"
//       role="img"
//       aria-label="Projects pass and fail ratio donut chart"
//     >
      

//       <circle
//         cx="${cx}"
//         cy="${cy}"
//         r="${radius}"
//         fill="none"
//         stroke="rgba(255, 255, 255, 0.1)"
//         stroke-width="${strokeWidth}"
//       />

//       <path
//         d="${passArc}"
//         fill="none"
//         stroke="#CCFCFF"
//         stroke-width="${strokeWidth}"
//         stroke-linecap="round"
//       />

//       ${
//         fail > 0
//           ? `
//             <path
//               d="${failArc}"
//               fill="none"
//               stroke="#ff8fa3"
//               stroke-width="${strokeWidth}"
//               stroke-linecap="round"
//             />
//           `
//           : ""
//       }

//       <text
//         x="${cx}"
//         y="${cy - 8}"
//         text-anchor="middle"
//         class="donut-main-value"
//       >
//         ${passPercentage}%
//       </text>

//       <text
//         x="${cx}"
//         y="${cy + 18}"
//         text-anchor="middle"
//         class="donut-label"
//       >
//         PASS rate
//       </text>

//       <g transform="translate(40, 275)">
//         <circle cx="0" cy="0" r="6" fill="#CCFCFF" />
//         <text x="14" y="4" class="legend-text">PASS: ${pass} (${passPercentage}%)</text>

//         <circle cx="145" cy="0" r="6" fill="#ff8fa3" />
//         <text x="159" y="4" class="legend-text">FAIL: ${fail} (${failPercentage}%)</text>
//       </g>
//     </svg>
//   `;

//   projectRatioChart.innerHTML = svg;
// }

function drawProjectRatioDonutChart(passFailData) {
  const { pass, fail } = passFailData;
  const total = pass + fail;

  if (total === 0) {
    projectRatioChart.innerHTML = "<p class='muted'>No project status found.</p>";
    return;
  }

  const passPercentage = Math.round((pass / total) * 100);
  const failPercentage = Math.round((fail / total) * 100);

  const size = 360;
  const cx = 180;
  const cy = 150;
  const radius = 104;
  const strokeWidth = 32;

  const passAngle = (pass / total) * 360;
  const failAngle = (fail / total) * 360;

  const passArc = describeArc(cx, cy, radius, 0, passAngle);
  const failArc = describeArc(cx, cy, radius, passAngle, passAngle + failAngle);

  const svg = `
    <svg
      viewBox="0 0 ${size} ${size}"
      role="img"
      aria-label="Projects pass and fail ratio donut chart"
      class="project-ratio-svg"
    >
      <defs>
        <filter id="donutGlow">
          <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
          <feMerge>
            <feMergeNode in="coloredBlur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>

        <linearGradient id="passGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#CCFCFF"/>
          <stop offset="100%" stop-color="#9FF8FF"/>
        </linearGradient>

        <linearGradient id="failGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#FF5C8F"/>
          <stop offset="100%" stop-color="#FF8FA3"/>
        </linearGradient>
      </defs>

      <circle
        cx="${cx}"
        cy="${cy}"
        r="${radius + 20}"
        class="donut-outer-ring"
      />

      <circle
        cx="${cx}"
        cy="${cy}"
        r="${radius}"
        fill="none"
        class="donut-track"
        stroke-width="${strokeWidth}"
      />

      <path
        d="${passArc}"
        fill="none"
        class="donut-pass"
        stroke-width="${strokeWidth}"
        stroke-linecap="round"
        filter="url(#donutGlow)"
      />

      ${
        fail > 0
          ? `
            <path
              d="${failArc}"
              fill="none"
              class="donut-fail"
              stroke-width="${strokeWidth}"
              stroke-linecap="round"
              filter="url(#donutGlow)"
            />
          `
          : ""
      }

      <circle
        cx="${cx}"
        cy="${cy}"
        r="${radius - 30}"
        class="donut-inner-glow"
      />

      <text
        x="${cx}"
        y="${cy - 8}"
        text-anchor="middle"
        class="donut-main-value"
      >
        ${passPercentage}%
      </text>

      <text
        x="${cx}"
        y="${cy + 26}"
        text-anchor="middle"
        class="donut-label"
      >
        PASS RATE
      </text>

      <g class="ratio-legend" transform="translate(38, 302)">
        <rect x="0" y="-22" width="130" height="42" rx="0" class="legend-box" />
        <circle cx="18" cy="-1" r="6" class="legend-dot pass-dot" />
        <text x="34" y="4" class="legend-text">PASS</text>
        <text x="88" y="4" class="legend-value">${pass}</text>

        <rect x="154" y="-22" width="130" height="42" rx="0" class="legend-box" />
        <circle cx="172" cy="-1" r="6" class="legend-dot fail-dot" />
        <text x="188" y="4" class="legend-text">FAIL</text>
        <text x="238" y="4" class="legend-value">${fail}</text>
      </g>
    </svg>
  `;

  projectRatioChart.innerHTML = svg;
}