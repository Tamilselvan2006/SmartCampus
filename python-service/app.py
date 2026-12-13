from flask import Flask, request, jsonify

app = Flask(__name__)

@app.get("/health")
def health():
    return jsonify({"status": "ok", "service": "Smart Campus Analytics"})

@app.post("/attendance-summary")
def attendance_summary():
    data = request.get_json(silent=True) or {}
    total = data.get("total_classes", 0)
    present = data.get("present_classes", 0)
    try:
        total, present = int(total), int(present)
        if total < 0 or present < 0 or present > total:
            raise ValueError()
        percentage = round((present / total) * 100, 2) if total else 0
        return jsonify({
            "total_classes": total,
            "present_classes": present,
            "attendance_percentage": percentage,
            "status": "Low attendance" if percentage < 75 else "Good attendance"
        })
    except (TypeError, ValueError):
        return jsonify({"message": "Provide valid class counts; present cannot exceed total."}), 400

@app.post("/performance")
def performance():
    data = request.get_json(silent=True) or {}
    try:
        score, maximum = float(data["score"]), float(data["max_score"])
        if maximum <= 0 or score < 0 or score > maximum:
            raise ValueError()
        percentage = round(score / maximum * 100, 2)
        grade = "A" if percentage >= 90 else "B" if percentage >= 80 else "C" if percentage >= 70 else "D" if percentage >= 50 else "F"
        return jsonify({"percentage": percentage, "grade": grade})
    except (KeyError, TypeError, ValueError):
        return jsonify({"message": "Provide valid score and max_score values."}), 400

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5001, debug=True)
