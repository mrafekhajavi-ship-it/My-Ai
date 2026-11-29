require('dotenv').config();
const express = require('express');
const multer = require('multer');
const OpenAI = require('openai');
const fs = require('fs');
const path = require('path');

const app = express();
const upload = multer({ dest: 'uploads/' });

app.use(express.json());
app.use(express.static('public'));

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

app.post('/chat', upload.single('file'), async (req, res) => {
    try {
        let userMessage = req.body.message || "";
        const selectedModel = req.body.selectedModel || "gpt-3.5-turbo";
        let fileContent = "";

        if (req.file) {
            const filePath = req.file.path;
            fileContent = fs.readFileSync(filePath, 'utf8');
            userMessage = `Context from file: ${fileContent}\n\nUser Question: ${userMessage}`;
            fs.unlinkSync(filePath);
        }

        const completion = await openai.chat.completions.create({
            model: selectedModel,
            messages: [{ role: "user", content: userMessage }],
        });

        res.json({ reply: completion.choices[0].message.content });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: error.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
