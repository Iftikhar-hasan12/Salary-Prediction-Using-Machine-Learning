import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LinearRegression
import pickle

print("Training model...")

# Dataset - Gender(0/1), Age, PhD(0/1)
np.random.seed(42)
n = 500

gender = np.random.choice([0, 1], n)          # 0=Female, 1=Male
age    = np.random.randint(22, 65, n)
phd    = np.random.choice([0, 1], n, p=[0.6, 0.4])  # 40% have PhD

salary = (30000
          + 500   * age
          + 2000  * gender
          + 15000 * phd
          + np.random.normal(0, 5000, n))

df = pd.DataFrame({'gender': gender, 'age': age, 'phd': phd, 'salary': salary})

# Remove outliers
Q1, Q3 = df['salary'].quantile(0.25), df['salary'].quantile(0.75)
IQR = Q3 - Q1
df = df[(df['salary'] >= Q1 - 1.5*IQR) & (df['salary'] <= Q3 + 1.5*IQR)]

X = df[['gender', 'age', 'phd']]
y = df['salary']

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

# Scale
scaler = StandardScaler()
X_train_scaled = scaler.fit_transform(X_train)
X_test_scaled  = scaler.transform(X_test)

# Train Multiple Linear Regression
model = LinearRegression()
model.fit(X_train_scaled, y_train)

print(f"Train R2: {model.score(X_train_scaled, y_train):.4f}")
print(f"Test  R2: {model.score(X_test_scaled,  y_test):.4f}")

# Save both artifacts
with open("scaler.pkl", "wb") as f:
    pickle.dump(scaler, f)

with open("model.pkl", "wb") as f:
    pickle.dump(model, f)

print("scaler.pkl saved")
print("model.pkl saved")
print("Done!")
