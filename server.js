const express = require('express');
const multer = require('multer');
const OpenAI = require('openai');
const fs = require('fs');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;

// ۱. اطمینان از وجود پوشه آپلود (بسیار مهم برای رفع ارور Connection Error)
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
    console.log('✅ Folder "uploads" created.');
}

// تنظیمات ذخیره‌سازی فایل‌ها
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});
const upload = multer({ storage: storage });

// تنظیمات OpenAI با آدرس FreeModel
const openai = new OpenAI({
    apiKey: 'secret-5c13839f86e31b9e7bdbb7bcda3aef9f9598d88f12a9a2bb', // کلید شما
    baseURL: 'https://freemodel.in/v1'
});

app.use(express.static('public'));
app.use(express.json());

app.post('/chat', upload.single('file'), async (req, res) => {
    try {
        const { message, selectedModel } = req.body;
        const file = req.file;

        let content = [{ type: "text", text: message }];

        // اگر فایلی آپلود شده باشه، به پیام اضافه میشه
        if (file) {
            content.push({
                type: "input_file",
                input_file: {
                    data: fs.readFileSync(file.path),
                    mime_type: file.mimetype
                }
            });
        }

        const response = await openai.chat.completions.create({
            model: selectedModel,
            messages: [{ role: "user", content: content }],
        });

        res.json({ reply: response.choices[0].message.content });

    } catch (error) {
        console.error('❌ Error:', error.message);
        res.status(500).json({ error: error.message });
    }
});

app.listen(port, () => {
    console.log(`🚀 Server running at http://localhost:${port}`);
});
 