const express = require('express');
const multer = require('multer');
const OpenAI = require('openai');
const fs = require('fs');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;

// ۱. تنظیمات API
const API_KEY = 'fm_5c13839f86e31b9e7bdbb7bcda3aef9f9598d88f12a9a2bb';

const openai = new OpenAI({
    apiKey: API_KEY,
    baseURL: 'https://freemodel.in/v1',
    defaultHeaders: {
        'Authorization': `Bearer ${API_KEY}`
    }
});

// ۲. مدیریت پوشه آپلود
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`)
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 10 * 1024 * 1024 }
});

app.use(express.static('public'));
app.use(express.json());

app.post('/chat', upload.single('file'), async (req, res) => {
    let filePath = null;
    try {
        const { message, selectedModel } = req.body;
        const file = req.file;
        if (file) filePath = file.path;

        if (!message && !file) {
            return res.status(400).json({ error: 'لطفاً پیام یا فایلی ارسال کنید.' });
        }

        let finalMessage = message || '';

        // اگر فایلی ارسال شده بود
        if (file) {
            const ext = path.extname(file.originalname).toLowerCase();
            // اگر فایل متنی یا کد بود، محتوایش را می‌خوانیم
            const textExtensions = ['.txt', '.js', '.php', '.json', '.html', '.css', '.md', '.log', '.yml', '.yaml'];
            
            if (textExtensions.includes(ext)) {
                try {
                    const fileContent = fs.readFileSync(file.path, 'utf8');
                    finalMessage += `\n\n--- محتوای فایل (${file.originalname}) ---\n` + fileContent;
                } catch (e) {
                    finalMessage += `\n\n[فایل ${file.originalname} آپلود شد ولی خواندن متن آن امکان‌پذیر نبود]`;
                }
            } else {
                finalMessage += `\n\n[فایل غیرمتنی ${file.originalname} با موفقیت آپلود شد]`;
            }
        }

        const response = await openai.chat.completions.create({
            model: selectedModel || 'Claude Haiku 5.5',
            messages: [{ role: "user", content: finalMessage }],
        });

        // پاکسازی فایل
        if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);

        res.json({ reply: response.choices[0].message.content });

    } catch (error) {
        console.error('❌ Server Error:', error.message);
        if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
        res.status(500).json({ error: error.message || 'خطای داخلی سرور' });
    }
});

app.listen(port, () => {
    console.log(`🚀 Server is running on port ${port}`);
});
