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

// اصلاح شده: اضافه کردن baseURL برای کار با FreeModel
const openai = new OpenAI({ 
    apiKey: process.env.OPENAI_API_KEY,
    baseURL: "https://freemodel.in/v1" 
});

app.post('/chat', upload.single('file'), async (req, res) => {
    try {
        let userMessage = req.body.message || "";
        const selectedModel = req.body.selectedModel || "gpt-3.5-turbo";
        let fileContent = "";

        if (req.file) {
            const filePath = req.file.path;
            // خواندن محتوای فایل (متنی)
            fileContent = fs.readFileSync(filePath, 'utf8');
            userMessage = `Context from file: ${fileContent}\n\nUser Question: ${userMessage}`;
            // حذف فایل از پوشه uploads بعد از خواندن برای جلوگیری از پر شدن حافظه
            fs.unlinkSync(filePath);
        }

        const completion = await openai.chat.completions.create({
            model: selectedModel,
            messages: [{ role: "user", content: userMessage }],
        });

        res.json({ reply: completion.choices[0].message.content });
    } catch (error) {
        console.error("Error details:", error);
        res.status(500).json({ error: error.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
