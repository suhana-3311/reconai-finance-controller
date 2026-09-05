// Generates synthetic company & bank transaction records for ReconAI.
// 42 exact matches, 6 amount mismatches, 5 missing-in-bank, 3 duplicates, 4 needs-review = 60 core cases.
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const customers = [
  "Aarav Mehta", "Priya Nair", "Rohan Kapoor", "Ishita Sharma", "Vikram Rao",
  "Ananya Iyer", "Karthik Pillai", "Sneha Deshmukh", "Aditya Bhatt", "Meera Joshi",
  "Nikhil Reddy", "Divya Menon", "Sahil Kapoor", "Tanya Gupta", "Arjun Malhotra",
  "Riya Chatterjee", "Yash Agarwal", "Pooja Verma", "Rahul Saxena", "Neha Kulkarni",
  "Siddharth Rao", "Kavya Krishnan", "Manav Singh", "Ritu Bansal", "Devansh Shah",
  "Alisha Khan", "Varun Chopra", "Simran Kaur", "Aryan Desai", "Nandini Rajan",
  "Harsh Vardhan", "Priyanka Das", "Suresh Pillai", "Anjali Rane", "Kunal Oberoi",
  "Shreya Bhatia", "Rajesh Iyer", "Fatima Sheikh", "Amitabh Suri", "Lavanya Menon",
  "Gaurav Thakur", "Radhika Nambiar", "Sameer Ansari", "Trisha Ghosh", "Vivek Ramesh",
  "Isha Kapadia", "Naveen Kumar", "Sonal Patel", "Rakesh Nair", "Anushka Sen",
];

const merchants = [
  "Orbit Retail Pvt Ltd", "Bluewave Logistics", "Solace Wellness Studio", "Craftline Interiors",
  "Northgate Traders", "Verve Apparel Co", "Sundial Bakery", "Pixel Forge Studios",
  "Harbor & Co Consulting", "Meridian Fitness", "Copperleaf Cafe", "Vantage Electronics",
];

function pad(n, len) {
  return String(n).padStart(len, "0");
}

function randomDate(baseDay, jitterHours = 0) {
  const d = new Date(2026, 7, baseDay, 10, 0, 0);
  d.setHours(d.getHours() + jitterHours);
  return d.toISOString().slice(0, 10);
}

function randomAmount(min, max) {
  const val = Math.floor(Math.random() * (max - min) + min);
  return Math.round(val / 10) * 10;
}

function pick(arr, i) {
  return arr[i % arr.length];
}

const company = [];
const bank = [];
let seq = 1;

function nextTx() {
  const id = `TX${pad(seq, 4)}`;
  seq += 1;
  return id;
}

// 42 exact matches
for (let i = 0; i < 42; i++) {
  const id = nextTx();
  const day = 1 + (i % 28);
  const amount = randomAmount(400, 60000);
  const record = {
    transaction_id: id,
    reference_id: `REF-${id}`,
    date: randomDate(day),
    customer_name: pick(customers, i),
    amount,
    currency: "INR",
    source: pick(merchants, i),
    payment_status: "Settled",
  };
  company.push({ ...record });
  bank.push({ ...record });
}

// 6 amount mismatches
const mismatchDeltas = [500, 1200, 300, 2500, 90, 4000];
for (let i = 0; i < 6; i++) {
  const id = nextTx();
  const day = 2 + i * 3;
  const companyAmount = randomAmount(1000, 80000);
  const bankAmount = companyAmount - mismatchDeltas[i];
  const record = {
    transaction_id: id,
    reference_id: `REF-${id}`,
    date: randomDate(day),
    customer_name: pick(customers, 42 + i),
    currency: "INR",
    source: pick(merchants, i + 3),
    payment_status: "Settled",
  };
  company.push({ ...record, amount: companyAmount });
  bank.push({ ...record, amount: bankAmount });
}

// 5 missing in bank (company has it, bank never received it)
for (let i = 0; i < 5; i++) {
  const id = nextTx();
  const day = 5 + i * 4;
  company.push({
    transaction_id: id,
    reference_id: `REF-${id}`,
    date: randomDate(day),
    customer_name: pick(customers, 20 + i),
    amount: randomAmount(2000, 75000),
    currency: "INR",
    source: pick(merchants, i + 6),
    payment_status: "Pending Settlement",
  });
}

// 3 duplicates (bank double-counted the same settlement)
for (let i = 0; i < 3; i++) {
  const id = nextTx();
  const day = 8 + i * 5;
  const amount = randomAmount(300, 5000);
  const record = {
    transaction_id: id,
    reference_id: `REF-${id}`,
    date: randomDate(day),
    customer_name: pick(customers, 30 + i),
    amount,
    currency: "INR",
    source: pick(merchants, i + 9),
    payment_status: "Settled",
  };
  company.push({ ...record });
  bank.push({ ...record });
  bank.push({ ...record, date: randomDate(day, 3) }); // duplicate settlement entry, hours later
}

// 4 needs-review (reference or date slightly different, amount matches)
for (let i = 0; i < 4; i++) {
  const id = nextTx();
  const day = 12 + i * 4;
  const amount = randomAmount(1000, 30000);
  const companyRef = `REF-${id}`;
  const bankRef = `REF-${id}-A`; // slightly different reference suffix
  company.push({
    transaction_id: id,
    reference_id: companyRef,
    date: randomDate(day),
    customer_name: pick(customers, 40 + i),
    amount,
    currency: "INR",
    source: pick(merchants, i),
    payment_status: "Settled",
  });
  bank.push({
    transaction_id: id,
    reference_id: bankRef,
    date: randomDate(day, 26), // date drifted past midnight boundary
    customer_name: pick(customers, 40 + i),
    amount,
    currency: "INR",
    source: pick(merchants, i),
    payment_status: "Settled",
  });
}

const outDir = path.join(__dirname, "..", "src", "data");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "companyTransactions.json"), JSON.stringify(company, null, 2));
fs.writeFileSync(path.join(outDir, "bankTransactions.json"), JSON.stringify(bank, null, 2));

console.log(`Generated ${company.length} company records and ${bank.length} bank records (${seq - 1} unique transaction ids).`);
