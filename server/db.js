import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import { assessSupplier } from "./risk.js";
import { DOCUMENT_TABLE_SQL } from "./documentService.js";

const db = new Database(process.env.DB_PATH || "server/supplyguard.db");
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','manager'))
);
CREATE TABLE IF NOT EXISTS suppliers (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, contactName TEXT, email TEXT,
  phone TEXT, registrationNumber TEXT, category TEXT, location TEXT,
  gstSubmitted INTEGER DEFAULT 0, licenceSubmitted INTEGER DEFAULT 0, certificationsSubmitted INTEGER DEFAULT 0,
  deliveryScore INTEGER DEFAULT 80, qualityComplaints INTEGER DEFAULT 0,
  financialStability TEXT DEFAULT 'Moderate', complianceStatus TEXT DEFAULT 'Under review',
  status TEXT DEFAULT 'Pending', createdAt TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS decisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, supplierId INTEGER, action TEXT, note TEXT,
  actor TEXT, createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(supplierId) REFERENCES suppliers(id)
);
`);
db.exec(DOCUMENT_TABLE_SQL);

const userCount = db.prepare("SELECT COUNT(*) n FROM users").get().n;
if (!userCount) {
  const hash = bcrypt.hashSync("demo1234", 10);
  const addUser = db.prepare("INSERT INTO users(name,email,password,role) VALUES(?,?,?,?)");
  addUser.run("Priya Sharma", "admin@supplyguard.demo", hash, "admin");
  addUser.run("Arjun Mehta", "manager@supplyguard.demo", hash, "manager");
}
const supplierCount = db.prepare("SELECT COUNT(*) n FROM suppliers").get().n;
if (!supplierCount) {
  const rows = [
    ["Apex Auto Components","Ravi Kumar","ravi@apex.example","+91 98765 10001","GST-29AAACA1001A1Z5","Precision parts","Bengaluru, Karnataka",1,1,1,96,0,"Good","Compliant","Approved"],
    ["Nova Electronics","Meera Rao","meera@nova.example","+91 98765 10002","GST-27AABCN2002B1Z6","Electronic components","Pune, Maharashtra",1,0,1,72,3,"Moderate","Under review","Pending"],
    ["Orion Metals","Sanjay Patel","sanjay@orion.example","+91 98765 10003","GST-24AAACO3003C1Z7","Raw materials","Ahmedabad, Gujarat",0,0,0,58,4,"Poor","Non-compliant","Pending"],
    ["Vertex Plastics","Neha Singh","neha@vertex.example","+91 98765 10004","GST-06AABCV4004D1Z8","Polymer components","Gurugram, Haryana",1,1,1,88,1,"Good","Compliant","Approved"],
    ["Zenith Fasteners","Imran Khan","imran@zenith.example","+91 98765 10005","GST-33AAACZ5005E1Z9","Fasteners","Chennai, Tamil Nadu",1,1,0,82,2,"Moderate","Compliant","Pending"]
  ];
  const ins = db.prepare(`INSERT INTO suppliers(name,contactName,email,phone,registrationNumber,category,location,gstSubmitted,licenceSubmitted,certificationsSubmitted,deliveryScore,qualityComplaints,financialStability,complianceStatus,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const insDecision = db.prepare("INSERT INTO decisions(supplierId,action,note,actor) VALUES(?,?,?,?)");
  const tx = db.transaction(() => {
    for (const r of rows) {
      const info = ins.run(...r);
      if (r[14] === "Approved") {
        insDecision.run(info.lastInsertRowid, "Approved", "Initial seeded baseline approval.", "Priya Sharma");
      }
    }
  });
  tx();
}
export { db };
export function enrich(s) {
  const assessment = assessSupplier(s);
  return { ...s, gstSubmitted: !!s.gstSubmitted, licenceSubmitted: !!s.licenceSubmitted,
    certificationsSubmitted: !!s.certificationsSubmitted, ...assessment };
}
