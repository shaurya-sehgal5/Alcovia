
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Project root = solution/
const PROJECT_ROOT = path.resolve(__dirname, "../..");

// Original data folder = alcovia-repo/data/
const SOURCE_DIR = path.resolve(PROJECT_ROOT, "../data");

// Runtime data = alcovia-repo/solution/storage/
const STORAGE_DIR = path.join(PROJECT_ROOT, "storage");

// Action log = alcovia-repo/solution/actions_log.jsonl
const ACTION_LOG = path.join(PROJECT_ROOT, "actions_log.jsonl");

const DATA_FILES = [
    "students.json",
    "parents.json",
    "coaches.json",
    "roadmaps.json",
    "sessions.json",
    "progress_logs.json",
    "faqs.json",
    "meta.json",
    "sample_calls.json"
];

const filePath = (filename) =>
    path.join(STORAGE_DIR, filename);

// Safely write JSON using a temporary file.
async function writeJson(filename, data) {
    const destination = filePath(filename);
    const temporary = `${destination}.tmp`;

    await fs.writeFile(
        temporary,
        JSON.stringify(data, null, 2) + "\n",
        "utf8"
    );

    await fs.rename(temporary, destination);
}

// Initialize working data from original data.
export async function initializeDataStore() {
    await fs.mkdir(STORAGE_DIR, { recursive: true });

    for (const filename of DATA_FILES) {
        const source = path.join(SOURCE_DIR, filename);
        const destination = filePath(filename);

        await fs.access(source);

        try {
            await fs.access(destination);
        } catch {
            await fs.copyFile(source, destination);
        }
    }

    try {
        await fs.access(ACTION_LOG);
    } catch {
        await fs.writeFile(ACTION_LOG, "", "utf8");
    }
}


export async function readActions() {
    try {
        const content = await fs.readFile(ACTION_LOG, "utf8");

        return content
            .split("\n")
            .filter(line => line.trim())
            .map(line => JSON.parse(line));
    } catch (error) {
        if (error.code === "ENOENT") return [];
        throw error;
    }
}


// Read one dataset.
export async function getData(filename) {
    if (!DATA_FILES.includes(filename)) {
        throw new Error(`Unknown dataset: ${filename}`);
    }

    const content = await fs.readFile(filePath(filename), "utf8");

    return JSON.parse(content);
}

// Update one dataset.
export async function updateData(filename, data) {
    if (!DATA_FILES.includes(filename)) {
        throw new Error(`Unknown dataset: ${filename}`);
    }

    await writeJson(filename, data);
}

// Append a successful action to the action log.

export async function appendAction(action) {
    const entry = {
        ...action,
        logged_at: action.logged_at ?? new Date().toISOString()
    };

    await fs.appendFile(
        ACTION_LOG,
        JSON.stringify(entry) + "\n",
        "utf8"
    );
}


// Restore original datasets and clear action history.
export async function resetDataStore() {
    for (const filename of DATA_FILES) {
        const source = path.join(SOURCE_DIR, filename);
        const destination = filePath(filename);

        await fs.copyFile(source, destination);
    }

    await fs.writeFile(ACTION_LOG, "", "utf8");
}
