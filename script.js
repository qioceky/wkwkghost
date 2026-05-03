const simpleGit = require("simple-git");
const moment = require("moment");
const jsonfile = require("jsonfile");
const random = require("random");
const fs = require("fs");
const path = require("path");

// ========================
// CONFIGURATION
// ========================
const Config = {
  TotalCommits: 100,
  DataFile: "./data.json",
  RetryAttempts: 3,
  PushAfterAll: true,
  Verbose: false,
};

// ========================
// UTILITIES
// ========================
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateRandomDate() {
  const now = moment();
  const pastYear = moment().subtract(1, "year");
  const diff = now.diff(pastYear, "days");
  const randomDay = randomInt(0, diff);
  const randomHour = randomInt(0, 23);
  const randomMinute = randomInt(0, 59);
  const randomSecond = randomInt(0, 59);

  return pastYear
    .add(randomDay, "days")
    .hour(randomHour)
    .minute(randomMinute)
    .second(randomSecond);
}

function formatDate(date) {
  return date.format("YYYY-MM-DD HH:mm:ss");
}

// ========================
// PROGRESS BAR
// ========================
function drawProgressBar(current, total, width = 40) {
  const ratio = current / total;
  const filled = Math.floor(ratio * width);
  const empty = width - filled;
  const bar = "█".repeat(filled) + "░".repeat(empty);
  const percent = (ratio * 100).toFixed(1);
  process.stdout.write(`\r  [${bar}]  ${percent}% (${current}/${total})`);
}

// ========================
// DATA FILE HANDLER
// ========================
function initDataFile() {
  if (!fs.existsSync(Config.DataFile)) {
    jsonfile.writeFileSync(Config.DataFile, { commits: 0, history: [] }, { spaces: 2 });
  }
}

function updateDataFile(commitDate) {
  const data = jsonfile.readFileSync(Config.DataFile);
  data.commits += 1;
  data.history.push({
    date: commitDate,
    timestamp: new Date().toISOString(),
  });
  jsonfile.writeFileSync(Config.DataFile, data, { spaces: 2 });
}

// ========================
// GIT OPERATIONS
// ========================
async function createCommit(git, date, attempt = 1) {
  try {
    const formattedDate = formatDate(date);
    const isoDate = date.toISOString();

    // Update data file
    updateDataFile(formattedDate);

    // Stage the file
    await git.add(Config.DataFile);

    // Commit with backdated timestamp
    await git.commit(`GhostCommit: ${formattedDate}`, {
      "--date": isoDate,
      "--no-verify": null,
    });

    if (Config.Verbose) {
      console.log(`  ✓ Commit: ${formattedDate}`);
    }

    return true;
  } catch (err) {
    if (attempt < Config.RetryAttempts) {
      await sleep(500);
      return createCommit(git, date, attempt + 1);
    }
    console.error(`\n  ✗ Failed to commit for ${formatDate(date)}: ${err.message}`);
    return false;
  }
}

async function pushCommits(git) {
  try {
    console.log("\n  Pushing commits to remote...");
    await git.push("origin", "main");
    console.log("  ✓ Push successful!");
  } catch (err) {
    try {
      await git.push("origin", "master");
      console.log("  ✓ Push successful!");
    } catch (err2) {
      console.error(`  ✗ Push failed: ${err2.message}`);
    }
  }
}

// ========================
// MAIN
// ========================
async function main() {
  const startTime = Date.now();
  const git = simpleGit();

  // Check if we're in a git repo
  const isRepo = await git.checkIsRepo();
  if (!isRepo) {
    console.error("  ✗ Error: Not a git repository. Run 'git init' first.");
    process.exit(1);
  }

  // Initialize data file
  initDataFile();

  console.log("\n+ GhostCommit: Auto Commit Tool +");
  console.log("+ AUTHOR : XTM26");
  console.log("+ GITHUB : XTM26");
  console.log(`  Total  : ${Config.TotalCommits}`);
  console.log(`  Push   : ${Config.PushAfterAll ? "after all" : "disabled"}`);
  console.log("");

  let successCount = 0;

  for (let i = 1; i <= Config.TotalCommits; i++) {
    const commitDate = generateRandomDate();
    const success = await createCommit(git, commitDate);
    if (success) successCount++;
    drawProgressBar(i, Config.TotalCommits);
    await sleep(randomInt(50, 150));
  }

  const duration = ((Date.now() - startTime) / 1000).toFixed(1);
  const speed = (successCount / duration).toFixed(1);

  console.log("\n");
  console.log("  ----------------------------------------");
  console.log(`  Success : ${successCount} commits`);
  console.log(`  Time    : ${duration}s`);
  console.log(`  Speed   : ${speed} commit/s`);
  console.log("  ----------------------------------------");
  console.log("");

  if (Config.PushAfterAll && successCount > 0) {
    await pushCommits(git);
  }

  console.log("  Done!\n");
}

main().catch((err) => {
  console.error("\n  ✗ Fatal error:", err.message);
  process.exit(1);
});
