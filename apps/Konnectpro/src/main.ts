import express from "express";
import mongoose from "mongoose";
import OpenAI from "openai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json());

// MongoDB Schema
const ServiceRequestSchema = new mongoose.Schema({
    query: String,
    service_type: String,
    urgency: String,
    issue: String,
    createdAt: { type: Date, default: Date.now },
});
const ServiceRequest = mongoose.model("ServiceRequest", ServiceRequestSchema);

// OpenAI Configuration
const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
});

// Connect to MongoDB
mongoose.connect(process.env.MONGO_URI!)
    .then(() => console.log("MongoDB connected"))
    .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : JSON.stringify(err);
        console.error("MongoDB connection error:", message);
    });

app.get("/", (req, res) => {
    res.send("KonnectPro Backend is running");
}
);

// Endpoint: Process User Query
app.post('/request-service', async (req, res) => {
    const { query } = req.body;

    try {
        const response = await openai.chat.completions.create({
            model: "gpt-3.5-turbo",
            messages: [
                { role: "system", content: "You are an assistant that extracts structured data from user service requests." },
                { role: "user", content: `Extract JSON with keys: service_type, urgency, issue from this query: "${query}"` }
            ],
            temperature: 0,
        });

        const aiText = response.choices[0].message?.content || "";

        let data: { service_type: string, urgency: string, issue: string };

        try {
            data = JSON.parse(aiText);
        } catch {
            return res.status(500).json({ error: "AI returned invalid JSON", aiText });
        }

        const request = await ServiceRequest.create({
            query,
            service_type: data.service_type,
            urgency: data.urgency,
            issue: data.issue
        });

        return res.json({ message: "Service request processed", request });
    } catch (error: unknown) {
        console.error(error);
        const message = error instanceof Error ? error.message : 'Unknown error';
        return res.status(500).json({ error: "Something went wrong", details: message });
    }
});

app.listen(process.env.PORT || 5000, () => console.log(`Server running on port ${process.env.PORT || 5000}`));
