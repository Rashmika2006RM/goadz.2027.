/**
 * go PAGEZ - Live Chat AI Assistant
 * Interactive Liquid Glass AI Customer Support & Marketplace Concierge
 * Powered by go PAGEZ Marketplace Intelligence
 */

(function() {
    // Prevent duplicate injection
    if (document.getElementById('goPagezChatWidget')) return;

    // Chat History in SessionStorage
    let chatHistory = [];
    try {
        chatHistory = JSON.parse(sessionStorage.getItem('goPagezChatHistory') || '[]');
    } catch(e) {
        chatHistory = [];
    }

    let isChatOpen = false;

    // HTML Template for the Live Chat AI Widget
    const widgetHtml = `
        <div id="goPagezChatWidget">
            <!-- Floating Launcher Button -->
            <button id="chatLauncherBtn" class="chat-launcher-btn" onclick="window.toggleLiveChat()" title="Chat with go PAGEZ AI Assistant">
                <div class="chat-pulse-ring"></div>
                <div class="chat-launcher-icon">
                    <i class="fa-solid fa-robot text-white fs-4"></i>
                </div>
                <span class="chat-unread-badge" id="chatUnreadBadge" style="display:none;">1</span>
                <span class="chat-launcher-label d-none d-sm-inline ms-2 fw-bold text-white small">AI Live Chat</span>
            </button>

            <!-- Chat Window -->
            <div id="chatWindow" class="chat-window" style="display:none;">
                <!-- Header -->
                <div class="chat-header">
                    <div class="d-flex align-items-center gap-2">
                        <div class="chat-ai-avatar">
                            <i class="fa-solid fa-robot text-primary"></i>
                            <span class="status-indicator"></span>
                        </div>
                        <div>
                            <h6 class="mb-0 fw-bold text-white fs-6">go PAGEZ AI Assistant</h6>
                            <div class="small text-white-50" style="font-size:11px;">
                                <span class="status-dot"></span> Online &bull; Instant Help
                            </div>
                        </div>
                    </div>
                    <div class="d-flex align-items-center gap-1">
                        <button class="btn btn-sm btn-link text-white-50 p-1" onclick="window.clearLiveChatHistory()" title="Restart Chat">
                            <i class="fa-solid fa-rotate-right"></i>
                        </button>
                        <button class="btn btn-sm btn-link text-white-50 p-1" onclick="window.toggleLiveChat()" title="Minimize">
                            <i class="fa-solid fa-xmark fs-5"></i>
                        </button>
                    </div>
                </div>

                <!-- Suggested Chips -->
                <div class="chat-chips-scroll" id="chatChipsContainer">
                    <button class="chat-chip" onclick="window.sendSuggestedPrompt('How do I post a free ad on go PAGEZ?')">📝 Post Free Ad</button>
                    <button class="chat-chip" onclick="window.sendSuggestedPrompt('Show me cars and vehicles for sale')">🚗 Cars &amp; Vehicles</button>
                    <button class="chat-chip" onclick="window.sendSuggestedPrompt('How can I contact customer support or WhatsApp?')">📞 Human Support</button>
                    <button class="chat-chip" onclick="window.sendSuggestedPrompt('What are the safety tips for buying?')">🛡️ Safety Tips</button>
                </div>

                <!-- Message Area -->
                <div class="chat-body" id="chatMessagesArea">
                    <!-- Messages will be injected here -->
                </div>

                <!-- Typing Indicator -->
                <div id="chatTypingIndicator" class="chat-typing-indicator" style="display:none;">
                    <span class="dot"></span><span class="dot"></span><span class="dot"></span>
                    <span class="small text-muted ms-2">go PAGEZ AI is thinking...</span>
                </div>

                <!-- Footer / Input Form -->
                <form class="chat-footer" id="chatInputForm" onsubmit="window.handleChatSubmit(event)">
                    <div class="input-group">
                        <button type="button" class="btn btn-outline-secondary chat-mic-btn" id="chatVoiceBtn" onclick="window.toggleVoiceRecognition()" title="Voice Input (Speech-to-Text)">
                            <i class="fa-solid fa-microphone text-primary"></i>
                        </button>
                        <input type="text" id="chatInput" class="form-control chat-input" placeholder="Ask anything or tap mic to speak..." autocomplete="off">
                        <button type="submit" class="btn btn-primary chat-send-btn" id="chatSendBtn" title="Send Message">
                            <i class="fa-solid fa-paper-plane"></i>
                        </button>
                    </div>
                    <div class="chat-disclaimer">
                        Powered by go PAGEZ Intelligence &bull; Voice &bull; English &amp; Sinhala
                    </div>
                </form>
            </div>
        </div>
    `;

    // Inject into body
    function injectWidget() {
        if (document.body) {
            const container = document.createElement('div');
            container.innerHTML = widgetHtml;
            document.body.appendChild(container.firstElementChild);
            renderChatHistory();
        } else {
            document.addEventListener('DOMContentLoaded', injectWidget);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', injectWidget);
    } else {
        injectWidget();
    }

    // Toggle Chat
    window.toggleLiveChat = function() {
        const win = document.getElementById('chatWindow');
        const badge = document.getElementById('chatUnreadBadge');
        if (!win) return;

        isChatOpen = !isChatOpen;
        if (isChatOpen) {
            win.style.display = 'flex';
            if (badge) badge.style.display = 'none';
            const input = document.getElementById('chatInput');
            if (input) setTimeout(() => input.focus(), 200);
            scrollChatToBottom();

            // First time greeting if empty
            if (chatHistory.length === 0) {
                setTimeout(() => {
                    appendAiMessage(`👋 <strong>Hello &amp; Ayubowan!</strong> Welcome to <strong>go PAGEZ</strong>.<br><br>I am your AI Assistant. Posting classified ads is <strong>100% Free</strong>! I can help you search listings, post an ad, or connect you with human support.<br><br>How may I help you today?`);
                }, 400);
            }
        } else {
            win.style.display = 'none';
        }
    };

    // Render Messages from session history
    function renderChatHistory() {
        const area = document.getElementById('chatMessagesArea');
        if (!area) return;
        area.innerHTML = '';

        chatHistory.forEach(msg => {
            const row = document.createElement('div');
            row.className = `chat-msg-row ${msg.sender}`;
            const timeStr = msg.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

            row.innerHTML = `
                <div class="chat-bubble ${msg.sender}">
                    <div>${msg.text}</div>
                    <div class="chat-time d-flex justify-content-between align-items-center" style="gap:8px;">
                        ${msg.sender === 'ai' ? `<button type="button" class="btn btn-link btn-xs p-0 text-muted speak-btn" onclick="window.speakAiMessage(this)" title="Listen Aloud" style="font-size:11px; text-decoration:none;"><i class="fa-solid fa-volume-high"></i></button>` : '<span></span>'}
                        <span>${timeStr}</span>
                    </div>
                </div>
            `;
            area.appendChild(row);
        });
        scrollChatToBottom();
    }

    // Voice Recognition (Speech-to-Text) Engine
    let recognition = null;
    let isListening = false;

    window.toggleVoiceRecognition = function() {
        const micBtn = document.getElementById('chatVoiceBtn');
        const input = document.getElementById('chatInput');
        const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;

        if (!SpeechRec) {
            alert('Speech Recognition is not supported by your current browser. Please try Google Chrome or Microsoft Edge.');
            return;
        }

        if (isListening) {
            if (recognition) recognition.stop();
            isListening = false;
            if (micBtn) {
                micBtn.classList.remove('listening');
                micBtn.innerHTML = '<i class="fa-solid fa-microphone text-primary"></i>';
            }
            return;
        }

        try {
            recognition = new SpeechRec();
            recognition.continuous = false;
            recognition.interimResults = false;
            recognition.lang = 'en-US';

            recognition.onstart = function() {
                isListening = true;
                if (micBtn) {
                    micBtn.classList.add('listening');
                    micBtn.innerHTML = '<i class="fa-solid fa-circle-dot text-danger fa-beat"></i>';
                }
                if (input) input.placeholder = '🎙️ Listening... speak now...';
            };

            recognition.onresult = function(event) {
                const transcript = event.results[0][0].transcript;
                if (input) {
                    input.value = transcript;
                }
                isListening = false;
                if (micBtn) {
                    micBtn.classList.remove('listening');
                    micBtn.innerHTML = '<i class="fa-solid fa-microphone text-primary"></i>';
                }
                setTimeout(() => {
                    const form = document.getElementById('chatInputForm');
                    if (form) form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
                }, 300);
            };

            recognition.onerror = function(err) {
                console.warn('Speech recognition notice:', err.error);
                isListening = false;
                if (micBtn) {
                    micBtn.classList.remove('listening');
                    micBtn.innerHTML = '<i class="fa-solid fa-microphone text-primary"></i>';
                }
                if (input) input.placeholder = 'Ask anything about ads, packages, rates...';
            };

            recognition.onend = function() {
                isListening = false;
                if (micBtn) {
                    micBtn.classList.remove('listening');
                    micBtn.innerHTML = '<i class="fa-solid fa-microphone text-primary"></i>';
                }
                if (input) input.placeholder = 'Ask anything about ads, packages, rates...';
            };

            recognition.start();
        } catch(e) {
            console.warn('Recognition start error:', e);
        }
    };

    // Text-to-Speech (Voice Output) Engine
    window.speakAiMessage = function(btn) {
        if (!('speechSynthesis' in window)) {
            alert('Text-to-speech audio is not supported in this browser.');
            return;
        }
        window.speechSynthesis.cancel();
        
        const bubble = btn.closest('.chat-bubble');
        if (!bubble) return;
        const textToSpeak = bubble.innerText.replace(/[\n\r]+/g, ' ').replace(/Copy/g, '').replace(/Claim Deal/g, '').replace(/View/g, '').trim();

        const utterance = new SpeechSynthesisUtterance(textToSpeak);
        utterance.rate = 1.0;
        utterance.pitch = 1.0;

        btn.innerHTML = '<i class="fa-solid fa-volume-high text-primary fa-beat"></i>';
        utterance.onend = () => {
            btn.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
        };
        utterance.onerror = () => {
            btn.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
        };
        window.speechSynthesis.speak(utterance);
    };

    function scrollChatToBottom() {
        const area = document.getElementById('chatMessagesArea');
        if (area) {
            setTimeout(() => {
                area.scrollTop = area.scrollHeight;
            }, 50);
        }
    }

    function appendUserMessage(text) {
        const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const msg = { sender: 'user', text: escapeUserText(text), time: timeStr };
        chatHistory.push(msg);
        saveChatHistory();
        renderChatHistory();
    }

    function appendAiMessage(htmlText) {
        const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const msg = { sender: 'ai', text: htmlText, time: timeStr };
        chatHistory.push(msg);
        saveChatHistory();
        renderChatHistory();

        // If closed, show unread badge
        if (!isChatOpen) {
            const badge = document.getElementById('chatUnreadBadge');
            if (badge) badge.style.display = 'flex';
        }
    }

    function saveChatHistory() {
        try {
            sessionStorage.setItem('goPagezChatHistory', JSON.stringify(chatHistory.slice(-30)));
        } catch(e) {}
    }

    function escapeUserText(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    window.clearLiveChatHistory = function() {
        chatHistory = [];
        sessionStorage.removeItem('goPagezChatHistory');
        renderChatHistory();
        setTimeout(() => {
            appendAiMessage(`Chat history cleared. 🧹<br><br>Hello again! How can I assist you on <strong>go PAGEZ</strong>?`);
        }, 300);
    };

    window.sendSuggestedPrompt = function(promptText) {
        if (!isChatOpen) window.toggleLiveChat();
        processUserInput(promptText);
    };

    window.handleChatSubmit = function(e) {
        e.preventDefault();
        const input = document.getElementById('chatInput');
        if (!input) return;
        const text = input.value.trim();
        if (!text) return;
        input.value = '';
        processUserInput(text);
    };

    // Main AI Engine & Intent Recognizer
    function processUserInput(rawText) {
        appendUserMessage(rawText);
        showTypingIndicator(true);

        const lower = rawText.toLowerCase().trim();

        setTimeout(() => {
            showTypingIndicator(false);
            const responseHtml = generateAiResponse(lower, rawText);
            appendAiMessage(responseHtml);
        }, 650);
    }

    function showTypingIndicator(show) {
        const el = document.getElementById('chatTypingIndicator');
        if (el) {
            el.style.display = show ? 'flex' : 'none';
            scrollChatToBottom();
        }
    }

    // AI Knowledge Base Engine
    function generateAiResponse(lower, original) {
        // 1. Free Posting Query
        if (lower.includes('membership') || lower.includes('package') || lower.includes('price') || lower.includes('cost') || lower.includes('free')) {
            return `
                🎉 <strong>Posting Ads is 100% FREE on go PAGEZ!</strong><br><br>
                Every user can post and customize classified ads completely free.<br><br>
                <a href="post-ad.html" class="btn btn-primary btn-sm chat-action-btn"><i class="fa-solid fa-plus me-1"></i> Post Free Ad Now</a>
            `;
        }

        // 3. Post Ad Query
        if (lower.includes('post') || lower.includes('publish') || lower.includes('sell') || lower.includes('danveem') || lower.includes('danna') || lower.includes('post an ad')) {
            return `
                📝 <strong>How to Post a Free Ad on go PAGEZ:</strong><br><br>
                1. Click the <strong>Post Ad</strong> button or visit <a href="post-ad.html">post-ad.html</a>.<br>
                2. Choose your <strong>Category</strong> (Cars, Property, Electronics, etc.) and Subcategory.<br>
                3. Enter a descriptive title (e.g. <em>"Toyota Prius 2018 Low Mileage Excellent Condition"</em>) and price.<br>
                4. Drag and drop up to 10 photos of your item.<br>
                5. Provide your contact phone/WhatsApp and click <strong>Publish Ad Now</strong>!<br><br>
                Standard listings are <strong>100% Free</strong>!<br><br>
                <a href="post-ad.html" class="btn btn-primary btn-sm chat-action-btn"><i class="fa-solid fa-plus me-1"></i> Post Free Ad Now</a>
            `;
        }

        // 4. Contact Support / WhatsApp Query
        if (lower.includes('contact') || lower.includes('support') || lower.includes('phone') || lower.includes('hotline') || lower.includes('whatsapp') || lower.includes('call') || lower.includes('human') || lower.includes('help')) {
            return `
                📞 <strong>go PAGEZ Support Contacts:</strong><br><br>
                &bull; <strong>Hotline:</strong> 011 255 0000<br>
                &bull; <strong>WhatsApp:</strong> +94 11 255 0000 (Available 24/7)<br>
                &bull; <strong>Email:</strong> go@support.lk<br>
                &bull; <strong>Location:</strong> Colombo, Sri Lanka<br><br>
                Our team is happy to assist you with ad publishing, payments, or account verification.<br><br>
                <a href="https://wa.me/94112550000?text=Hi%20goPAGEZ%20Support,%20I%20need%20assistance." target="_blank" class="btn btn-success btn-sm chat-action-btn"><i class="fa-brands fa-whatsapp me-1"></i> Chat on WhatsApp (011 255 0000)</a>
                <a href="tel:0112550000" class="btn btn-outline-primary btn-sm chat-action-btn"><i class="fa-solid fa-phone me-1"></i> Call Hotline</a>
            `;
        }

        // 5. Safety & Trust Tips
        if (lower.includes('safe') || lower.includes('scam') || lower.includes('fraud') || lower.includes('pay') || lower.includes('trust')) {
            return `
                🛡️ <strong>Safety Tips for Buyers on go PAGEZ:</strong><br><br>
                &bull; <strong>Never pay in advance:</strong> Avoid bank transfers before inspecting the item in person.<br>
                &bull; <strong>Meet in public places:</strong> Always meet sellers in safe, well-lit public locations.<br>
                &bull; <strong>Inspect thoroughly:</strong> Test electronic items and verify vehicle or property registration documents with official authorities.<br>
                &bull; <strong>Report suspicious listings:</strong> Click the "Report this ad" link on any ad page to alert our moderation team immediately.
            `;
        }

        // 6. Account, Login, Register
        if (lower.includes('account') || lower.includes('login') || lower.includes('register') || lower.includes('sign in') || lower.includes('sign up')) {
            return `
                🔐 <strong>Account &amp; Registration:</strong><br><br>
                You can create a <strong>Member</strong> (Personal) or <strong>Advertiser</strong> (Business) account on go PAGEZ.<br><br>
                &bull; <a href="register.html" class="fw-bold">Create New Account</a> (Google, Facebook, or Email)<br>
                &bull; <a href="login.html" class="fw-bold">Log in to Existing Account</a><br><br>
                <a href="register.html" class="btn btn-primary btn-sm chat-action-btn"><i class="fa-solid fa-user-plus me-1"></i> Register Free</a>
                <a href="login.html" class="btn btn-outline-primary btn-sm chat-action-btn"><i class="fa-solid fa-right-to-bracket me-1"></i> Login</a>
            `;
        }

        // 7. Live Database Search (Cars, Electronics, Phones, Property, etc.)
        const searchMatches = searchLiveDatabase(lower);
        if (searchMatches && searchMatches.length > 0) {
            let listHtml = `🔍 <strong>Found ${searchMatches.length} matching listings in our marketplace:</strong><br><br>`;
            searchMatches.slice(0, 3).forEach(item => {
                const link = (item.categoryKey === 'property' ? 'property-ad-details.html' : 'ad-details.html') + `?id=${encodeURIComponent(item.id)}`;
                listHtml += `
                    <div class="p-2 mb-2 rounded bg-light border" style="font-size:12px;">
                        <a href="${link}" class="fw-bold text-decoration-none text-dark d-block">${item.title}</a>
                        <div class="text-primary fw-bold">${item.price} &bull; <span class="text-muted fw-normal">${item.location}</span></div>
                    </div>
                `;
            });
            listHtml += `<a href="all-ads.html?q=${encodeURIComponent(original)}" class="btn btn-primary btn-sm chat-action-btn mt-1">View All Matching Ads <i class="fa-solid fa-arrow-right ms-1"></i></a>`;
            return listHtml;
        }

        // 8. Greetings (Sinhala / English)
        if (lower.includes('hello') || lower.includes('hi') || lower.includes('hey') || lower.includes('ayubowan') || lower.includes('kohomada') || lower.includes('subha')) {
            return `
                👋 <strong>Hello &amp; Ayubowan!</strong> How can I help you today?<br><br>
                You can ask me about:<br>
                &bull; 🚗 Finding vehicles, property, or mobile phones<br>
                &bull; 📝 How to post a free ad<br>
                &bull; 📞 Talking to human support on WhatsApp
            `;
        }

        // Default Fallback with guided actions
        return `
            🤖 I understand you're inquiring about <em>"${escapeUserText(original)}"</em>.<br><br>
            Here are quick actions you can take right now:<br>
            &bull; <a href="all-ads.html?q=${encodeURIComponent(original)}" class="fw-bold">Search all marketplace ads for "${escapeUserText(original)}"</a><br>
            &bull; <a href="post-ad.html" class="fw-bold">Post a Free Classified Ad</a><br><br>
            Would you like to speak directly with our human support team on WhatsApp?
            <br>
            <a href="https://wa.me/94112550000?text=Hi%20goPAGEZ,%20I%20have%20an%20inquiry%20regarding:%20${encodeURIComponent(original)}" target="_blank" class="btn btn-success btn-sm chat-action-btn mt-2">
                <i class="fa-brands fa-whatsapp me-1"></i> Chat with Human Support
            </a>
        `;
    }

    // Search Classifieds DB in LocalStorage
    function searchLiveDatabase(query) {
        try {
            const pubAds = JSON.parse(localStorage.getItem('publishedAds') || '[]');
            const db = JSON.parse(localStorage.getItem('classifiedDB') || '{}');
            const all = [...pubAds, ...(db.ads || [])];
            
            const words = query.split(' ').filter(w => w.length > 2);
            if (words.length === 0) return [];

            return all.filter(ad => {
                const combined = `${ad.title} ${ad.category} ${ad.description || ''} ${ad.location}`.toLowerCase();
                return words.some(w => combined.includes(w));
            });
        } catch(e) {
            return [];
        }
    }

})();
