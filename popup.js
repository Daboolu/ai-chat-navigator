document.addEventListener('DOMContentLoaded', () => {
    const listContainer = document.getElementById('question-list');
    const statusDiv = document.getElementById('status');
    const searchInput = document.getElementById('search-input');
    const refreshBtn = document.getElementById('refresh-btn');

    // 1. 获取新按钮
    const toggleAllBtn = document.getElementById('toggle-all-btn');
    
    // 2. 定义全局状态 (默认为 true，因为列表默认是展开的)
    let isGlobalExpanded = true;

    let allData = [];

    function loadData() {
        statusDiv.style.display = 'block';
        statusDiv.innerText = "加载中...";
        listContainer.innerHTML = ''; 

        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            chrome.tabs.sendMessage(tabs[0].id, { action: "get_titles" }, (response) => {
                if (chrome.runtime.lastError || !response || !response.contents) {
                     statusDiv.innerText = "获取失败或需刷新网页";
                     return;
                }
                
                statusDiv.style.display = 'none';
                allData = response.contents;
                renderList(allData);

                // --- 【新增代码】: 状态归位 ---
                // 因为 renderList 默认生成的都是展开的列表
                // 所以无论之前是什么状态，这里都要强制重置为“已展开”状态
                isGlobalExpanded = true;
                toggleAllBtn.innerHTML = '➖';
                toggleAllBtn.title = "全部收起";
            });
        });
    }
    // 初始化加载
    loadData();
    // 点击刷新按钮时重新加载
    refreshBtn.addEventListener('click', loadData);

    function renderList(data) {
        listContainer.innerHTML = '';

        if (data.length === 0) {
            listContainer.innerHTML = '<div style="text-align:center; color:#ccc; padding:20px;">无搜索结果</div>';
            return;
        }

        data.forEach((item, displayIndex) => {
            const li = document.createElement('li');
            li.className = 'list-item';

            // 1. 准备两份数据
            // A. 完整版 (保留格式)
            const fullTextContent = `${displayIndex + 1}. ${item.text.replace(/\n+/g, '\n')}`;
            // B. 简写版 (去掉换行，变成空格，方便单行显示)
            const summaryTextContent = `${displayIndex + 1}. ${item.text.replace(/[\r\n]+/g, ' ')}`;

            // 2. 创建布局容器
            const containerDiv = document.createElement('div');
            containerDiv.className = 'item-container';

            // 3. 创建文本框
            const textSpan = document.createElement('div');
            textSpan.className = 'item-text'; 
            
            // --- 默认状态：展开 (显示完整) ---
            textSpan.innerText = fullTextContent;
            textSpan.title = "点击跳转";
            
            // 绑定跳转逻辑
            const jumpAction = (e) => {
                e.stopPropagation();
                chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                    chrome.tabs.sendMessage(tabs[0].id, { 
                        action: "scroll_to", 
                        targetId: item.id 
                    });
                });
            };
            textSpan.addEventListener('click', jumpAction);

            // 4. 创建箭头按钮
            const arrowBtn = document.createElement('button');
            arrowBtn.className = 'expand-btn';
            // 默认状态：展开 -> 显示“向上”箭头 (意思是：点击这里收起)
            arrowBtn.innerHTML = '▲'; 
            arrowBtn.title = "收起";

            // 5. 绑定展开/收起 核心逻辑
            // 用一个变量记录当前是不是“展开状态”
            let isExpanded = true; 

            arrowBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                
                if (isExpanded) {
                    // --- 动作：去收起 ---
                    isExpanded = false;
                    // 1. 文字变成简写版
                    textSpan.innerText = summaryTextContent;
                    // 2. 加上 CSS 限制 (单行省略号)
                    textSpan.classList.add('summary-mode');
                    // 3. 图标变成“向下” (意思是：点击这里展开)
                    arrowBtn.innerHTML = '▼';
                    arrowBtn.title = "展开";
                } else {
                    // --- 动作：去展开 ---
                    isExpanded = true;
                    // 1. 文字恢复完整版
                    textSpan.innerText = fullTextContent;
                    // 2. 去掉 CSS 限制
                    textSpan.classList.remove('summary-mode');
                    // 3. 图标变成“向上”
                    arrowBtn.innerHTML = '▲';
                    arrowBtn.title = "收起";
                }
            });

            // 6. 组装
            containerDiv.appendChild(textSpan);
            containerDiv.appendChild(arrowBtn);
            li.appendChild(containerDiv);
            listContainer.appendChild(li);
        });
    }

    // 3. 添加一键切换逻辑
    toggleAllBtn.addEventListener('click', () => {
        // 切换目标状态
        isGlobalExpanded = !isGlobalExpanded;

        // 更新按钮图标
        if (isGlobalExpanded) {
            toggleAllBtn.innerHTML = '➖';
            toggleAllBtn.title = "全部收起";
        } else {
            toggleAllBtn.innerHTML = '➕';
            toggleAllBtn.title = "全部展开";
        }

        // 核心魔法：找到所有列表项里的“小按钮”
        const allExpandBtns = document.querySelectorAll('.list-item .expand-btn');

        allExpandBtns.forEach(btn => {
            // 获取小按钮当前的图标
            const icon = btn.innerHTML;

            // 情况 A：我们要【全收起】，但这个是【展开(▲)】的 -> 点它！
            if (!isGlobalExpanded && icon === '▲') {
                btn.click();
            }
            
            // 情况 B：我们要【全展开】，但这个是【收起(▼)】的 -> 点它！
            else if (isGlobalExpanded && icon === '▼') {
                btn.click();
            }
            
            // 其他情况（比如我们要全展开，而它已经是展开的） -> 不动它
        });
    });

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const activeTab = tabs[0];

        chrome.tabs.sendMessage(activeTab.id, { action: "get_titles" }, (response) => {
            if (chrome.runtime.lastError || !response || !response.contents || response.contents.length === 0) {
                statusDiv.innerText = "未找到气泡 (请刷新页面)";
                return;
            }

            statusDiv.style.display = 'none';

            // 直接存储传回来的对象 (里面已经包含了 id 和 text)
            allData = response.contents;

            renderList(allData);
        });
    });

    searchInput.addEventListener('input', (e) => {
        const keyword = e.target.value.toLowerCase().trim();
        const filteredData = allData.filter(item => {
            return item.text.toLowerCase().includes(keyword);
        });
        renderList(filteredData);
    });
});