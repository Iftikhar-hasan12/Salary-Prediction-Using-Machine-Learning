import pickle
import pymysql
import numpy as np
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── DB config (XAMPP defaults) ──────────────────────────
DB = {
    "host":     "localhost",
    "user":     "root",
    "password": "",
    "database": "salaryai_paper1",
    "cursorclass": pymysql.cursors.DictCursor,
}

# ── Load scaler and model ───────────────────────────────
with open("scaler.pkl", "rb") as f:
    scaler = pickle.load(f)

with open("model.pkl", "rb") as f:
    model = pickle.load(f)

print("scaler.pkl loaded")
print("model.pkl loaded")

# ── Auto-create table on startup ────────────────────────
def init_db():
    conn = pymysql.connect(**DB)
    with conn.cursor() as cur:
        cur.execute("""
            CREATE TABLE IF NOT EXISTS predictions (
                id               INT NOT NULL AUTO_INCREMENT,
                predicted_salary DECIMAL(12,2) NOT NULL,
                gender           TINYINT NOT NULL,
                age              TINYINT NOT NULL,
                phd              TINYINT NOT NULL,
                created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """)
    conn.commit()
    conn.close()

try:
    init_db()
    print("DB table ready")
except Exception as e:
    print(f"DB warning: {e}")

# ── Routes ───────────────────────────────────────────────

@app.get("/")
def root():
    return {"status": "ok", "message": "SalaryAI API running"}

@app.get("/health")
def health():
    try:
        conn = pymysql.connect(**DB)
        conn.close()
        return {"status": "ok", "db": "connected"}
    except:
        return {"status": "ok", "db": "disconnected"}

@app.post("/predict")
async def predict(data: dict):
    gender = int(data["gender"])
    age    = int(data["age"])
    phd    = int(data["phd"])

    # Scale then predict
    raw    = np.array([[gender, age, phd]])
    scaled = scaler.transform(raw)
    salary = int(round(model.predict(scaled)[0]))

    # Save to DB
    saved = False
    try:
        conn = pymysql.connect(**DB)
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO predictions (predicted_salary, gender, age, phd) VALUES (%s, %s, %s, %s)",
                (salary, gender, age, phd)
            )
        conn.commit()
        conn.close()
        saved = True
    except Exception as e:
        print(f"DB save error: {e}")

    return {"predicted_salary": salary, "saved": saved}

@app.get("/history")
def history(limit: int = 10, offset: int = 0):
    try:
        conn = pymysql.connect(**DB)
        with conn.cursor() as cur:
            cur.execute("SELECT COUNT(*) AS total FROM predictions")
            total = cur.fetchone()["total"]

            # NOTE: %% is required to escape % inside pymysql queries
            # Using single % would make pymysql treat them as parameter placeholders
            cur.execute("""
                SELECT id, predicted_salary, gender, age, phd,
                       DATE_FORMAT(created_at, '%%Y-%%m-%%dT%%H:%%i:%%s') AS created_at
                FROM predictions
                ORDER BY created_at DESC
                LIMIT %s OFFSET %s
            """, (limit, offset))
            rows = cur.fetchall()
        conn.close()

        for r in rows:
            r["gender_label"] = "Male"   if r["gender"] == 1 else "Female"
            r["phd_label"]    = "PhD"    if r["phd"]    == 1 else "No PhD"

        return {"total": total, "records": rows}

    except Exception as e:
        print(f"ERROR in /history: {e}")
        return {"total": 0, "records": []}

@app.get("/stats")
def stats():
    try:
        conn = pymysql.connect(**DB)
        with conn.cursor() as cur:
            cur.execute("""
                SELECT COUNT(*) AS total,
                       AVG(predicted_salary) AS avg_sal,
                       MAX(predicted_salary) AS max_sal,
                       MIN(predicted_salary) AS min_sal
                FROM predictions
            """)
            row = cur.fetchone()
        conn.close()
        return {
            "total_predictions": row["total"] or 0,
            "avg_salary": round(float(row["avg_sal"]), 2) if row["avg_sal"] else None,
            "max_salary": float(row["max_sal"]) if row["max_sal"] else None,
            "min_salary": float(row["min_sal"]) if row["min_sal"] else None,
        }
    except Exception as e:
        print(f"ERROR in /stats: {e}")
        return {"total_predictions": 0, "avg_salary": None, "max_salary": None, "min_salary": None}

@app.delete("/history/{record_id}")
def delete(record_id: int):
    try:
        conn = pymysql.connect(**DB)
        with conn.cursor() as cur:
            cur.execute("DELETE FROM predictions WHERE id = %s", (record_id,))
            affected = cur.rowcount
        conn.commit()
        conn.close()
        return {"deleted": affected > 0}
    except Exception as e:
        print(f"ERROR in /delete: {e}")
        return {"deleted": False}

if __name__ == "__main__":
    print("\n SalaryAI API starting...")
    print(" URL:  http://127.0.0.1:8000")
    print(" Docs: http://127.0.0.1:8000/docs\n")
    uvicorn.run(app, host="127.0.0.1", port=8000)
