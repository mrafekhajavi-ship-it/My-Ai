require('dotenv').config();
const express = require('express');
const multer = require('multer');
const OpenAI = require('openai');
const fs = require('fs');
const path = require('path');

const app = express();

// --- اصلاح اصلی: ساخت خودکار پوشه آپلود ---
const uploadDir = 'uploads';
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir);
    console.log('Directory "uploads" created successfully.');
}

const upload = multer({ dest: uploadDir });
// ---------------------------------------

app.use(express.json());
app.use(express.static('public'));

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
            
            // بررسی اینکه آیا فایل واقعاً متنی است یا خیر
            try {
                fileContent = fs.readFileSync(filePath, 'utf8');
                userMessage = `[File Content]:\n${fileContent}\n\n[User Question]: ${userMessage}`;
            } catch (readError) {
                return res.status(400).json({ error: "فایل ارسالی قابل خواندن نیست (فقط متن)." });
            }

            // حذف فایل از سرور بعد از خواندن برای جلوگیری از پر شدن فضای Render
            fs.unlinkSync(filePath);
        }

        if (!userMessage.trim() && !req.file) {
            return res.status(400).json({ error: "لطفاً پیام یا فایلی ارسال کنید." });
        }

        const completion = await openai.chat.completions.create({
            model: selectedModel,
            messages: [{ role: "user", content: userMessage }],
        });

        res.json({ reply: completion.choices[0].message.content });
    } catch (error) {
        console.error("Error details:", error);
        // ارسال پیام خطای دقیق‌تر به کلاینت برای عیب‌یابی بهتر
        res.status(500).json({ error: error.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
 