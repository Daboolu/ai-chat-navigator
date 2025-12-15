// content.js

const SITES = {
    gemini: {
        domain: 'google.com',
        bubble: '.user-query-bubble-with-background',
        text: null 
    },
    chatgpt: {
        domain: 'chatgpt.com', 
        // 增加容错
        bubble: '.user-message-bubble-color, [data-message-author-role="user"]', 
        text: '.whitespace-pre-wrap' 
    }
};

function getCurrentSite() {
    const hostname = window.location.hostname;
    if (hostname.includes('chatgpt.com') || hostname.includes('openai.com')) return SITES.chatgpt;
    if (hostname.includes('google.com')) return SITES.gemini;
    return null;
}

// 生成一个随机ID
function generateUUID() {
    return 'ai-nav-' + Math.random().toString(36).substr(2, 9);
}

function getUserQuestions(siteConfig) {
    if (!siteConfig) return [];
    
    // 获取所有气泡
    const items = Array.from(document.querySelectorAll(siteConfig.bubble));
    
    // 过滤并处理
    return items.map(item => {
        // 1. 获取或生成唯一 ID
        // 如果这个元素之前没贴过 ID，就给它贴一个
        if (!item.dataset.aiId) {
            item.dataset.aiId = generateUUID();
        }

        // 2. 获取文本
        let text = item.innerText;
        if (siteConfig.text) {
            const textEl = item.querySelector(siteConfig.text);
            if (textEl) text = textEl.innerText;
        }

        // 返回包含 ID 和 文本 的对象，外层过滤掉空文本
        return {
            id: item.dataset.aiId, // <--- 关键：把身份证号带上
            text: text ? text.trim() : "",
            element: item // 暂时存着，方便内部使用，不发给 popup
        };
    }).filter(obj => obj.text.length > 0);
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    const currentSite = getCurrentSite();
    if (!currentSite) return;

    // 每次都重新扫描一遍 DOM，确保获取最新状态
    const questions = getUserQuestions(currentSite);

    if (request.action === "get_titles") {
        // 只把 id 和 text 发送给 popup (element 对象发不过去，因为包含循环引用)
        const payload = questions.map(q => ({
            id: q.id, 
            text: q.text
        }));
        
        sendResponse({ contents: payload });
    } 
    
    else if (request.action === "scroll_to") {
        // --- 修改：根据 ID 查找元素 ---
        const targetId = request.targetId; // 接收 ID
        
        // 直接在 DOM 里找有这个 ID 的元素
        // 这样无论它现在排第几，都能找到
        const targetElement = document.querySelector(`[data-ai-id="${targetId}"]`);
        
        if (targetElement) {
            targetElement.scrollIntoView({ behavior: 'auto', block: 'center' });
            

            // 高亮动效
            targetElement.style.transition = "background-color 0.3s";
            targetElement.style.backgroundColor = "rgba(255, 255, 0, 0.2)";
            targetElement.style.outline = "2px solid #ff4081";
            
            setTimeout(() => {
                targetElement.style.backgroundColor = "";
                targetElement.style.outline = "none";
            }, 1500);
        } else {
            console.log("元素找不到了，可能被移除了");
        }
    }
});