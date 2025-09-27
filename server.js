// server.js
import express from "express";
import cors from "cors";
import bodyParser from "body-parser";
import OpenAI from "openai";
import dotenv from "dotenv";

dotenv.config();
const app = express();
const port = process.env.PORT || 3000;

// ===== Middleware =====
app.use(cors());
app.use(bodyParser.json());
app.use(express.static("public")); // serve HTML, CSS, JS from 'public' folder

// ===== OpenAI Setup =====
const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
});

// ===== Routes =====
app.post("/api/analyze", async (req, res) => {
    try {
        const { prompt, data } = req.body;
        if (!prompt || !data) return res.status(400).json({ error: "Missing prompt or data" });

        // Combine prompt + JSON dataset
        const systemPrompt = `You are a hospital AI analyst. Analyze this weekly dataset and provide insights:\n${JSON.stringify(data)}`;
        const userPrompt = prompt;

        const completion = await openai.chat.completions.create({
            model: "gpt-4o-mini",
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userPrompt }
            ],
            temperature: 0.7,
            max_tokens: 500
        });

        const answer = completion.choices[0].message.content;
        res.json({ answer });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "AI analysis failed" });
    }
});

// ===== Start Server =====
app.listen(port, () => {
    console.log(`AI Clinic Dashboard server running at http://localhost:${port}`);
});
document.getElementById("aiAnalyzeBtn")?.addEventListener("click", async () => {
    if (!OPENAI_API_KEY) return alert("⚠️ Set your OpenAI API Key first!");

    const prompt = document.getElementById("aiPrompt").value.trim();
    const output = document.getElementById("aiOutput");

    if (!prompt) return output.textContent = "⚠️ Enter a prompt first.";

    output.textContent = "⏳ Analyzing with AI...";

    try {
        const response = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${OPENAI_API_KEY}`
            },
            body: JSON.stringify({
                model: "gpt-4o-mini",
                messages: [
                    { role: "system", content: "You are a professional hospital AI analyst." },
                    { role: "user", content: prompt }
                ],
                temperature: 0.7,
                max_tokens: 500
            })
        });

        const json = await response.json();
        if (json.error) output.textContent = "❌ " + json.error.message;
        else output.textContent = json.choices[0].message.content;

    } catch (err) {
        output.textContent = "❌ Request failed: " + err.message;
    }
});
