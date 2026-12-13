import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Bot, LoaderCircle, MessageCircle, Mic, Send, Volume2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { apiRequest, isPythonBackendConfigured } from '../data/api';
function isLanguageList(value) {
    return (Array.isArray(value) &&
        value.every((language) => typeof language === 'object' &&
            language !== null &&
            'code' in language &&
            typeof language.code === 'string' &&
            'name' in language &&
            typeof language.name === 'string'));
}
export function ReLifeChatbot() {
    const [isOpen, setIsOpen] = useState(false);
    const [languages, setLanguages] = useState([]);
    const [language, setLanguage] = useState('en');
    const [messages, setMessages] = useState([]);
    const [draft, setDraft] = useState('');
    const [isLoadingLanguages, setIsLoadingLanguages] = useState(false);
    const [isSending, setIsSending] = useState(false);
    const [isListening, setIsListening] = useState(false);
    const [error, setError] = useState('');
    const messagesEndRef = useRef(null);
    const recognitionRef = useRef(null);
    const nextMessageId = useRef(0);
    const closeChat = () => {
        recognitionRef.current?.stop();
        window.speechSynthesis?.cancel();
        setIsOpen(false);
    };
    useEffect(() => {
        if (!isOpen || languages.length > 0)
            return;
        if (!isPythonBackendConfigured) {
            setError('Connect the Python backend and configure Google Translation to start chatting.');
            return;
        }
        let cancelled = false;
        setIsLoadingLanguages(true);
        setError('');
        void apiRequest('/relife/languages')
            .then((data) => {
            if (cancelled)
                return;
            const availableLanguages = data?.languages;
            if (!isLanguageList(availableLanguages)) {
                throw new Error('The translation service returned an invalid language list.');
            }
            setLanguages(availableLanguages);
            const browserLanguage = navigator.language.toLowerCase();
            const browserBaseLanguage = browserLanguage.split('-')[0];
            const preferredLanguage = availableLanguages.find((item) => item.code.toLowerCase() === browserLanguage)
                ?? availableLanguages.find((item) => item.code.toLowerCase() === browserBaseLanguage);
            if (preferredLanguage)
                setLanguage(preferredLanguage.code);
        })
            .catch((cause) => {
            if (!cancelled) {
                setError(cause instanceof Error ? cause.message : 'Could not load languages.');
            }
        })
            .finally(() => {
            if (!cancelled)
                setIsLoadingLanguages(false);
        });
        return () => {
            cancelled = true;
        };
    }, [isOpen, languages.length]);
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, [messages, isSending]);
    useEffect(() => () => {
        recognitionRef.current?.stop();
        window.speechSynthesis?.cancel();
    }, []);
    const sendMessage = async (event) => {
        event.preventDefault();
        const text = draft.trim();
        if (!text || isSending)
            return;
        if (!isPythonBackendConfigured) {
            setError('Connect the Python backend and configure Google Translation to start chatting.');
            return;
        }
        const userMessage = { id: nextMessageId.current++, role: 'user', text };
        setMessages((current) => [...current, userMessage]);
        setDraft('');
        setError('');
        setIsSending(true);
        try {
            const data = await apiRequest('/relife/chat', {
                method: 'POST',
                body: JSON.stringify({ message: text, target_language: language }),
            });
            const reply = data?.reply;
            if (typeof reply !== 'string' || !reply.trim()) {
                throw new Error('The translation service returned an invalid reply.');
            }
            setMessages((current) => [
                ...current,
                { id: nextMessageId.current++, role: 'assistant', text: reply },
            ]);
        }
        catch (cause) {
            setError(cause instanceof Error ? cause.message : 'ReLife could not send your message.');
        }
        finally {
            setIsSending(false);
        }
    };
    const toggleVoiceInput = () => {
        if (isListening) {
            recognitionRef.current?.stop();
            return;
        }
        const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
        if (!Recognition) {
            setError('Voice input is not supported in this browser. You can still type your message.');
            return;
        }
        const recognition = new Recognition();
        recognition.lang = language;
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;
        recognition.onresult = (event) => {
            const transcript = event.results[0]?.[0]?.transcript;
            if (transcript)
                setDraft((current) => `${current}${current ? ' ' : ''}${transcript}`);
        };
        recognition.onerror = (event) => {
            setError(event.error === 'not-allowed' ? 'Allow microphone access to use voice input.' : 'Voice input stopped. Try again or type your message.');
        };
        recognition.onend = () => {
            recognitionRef.current = null;
            setIsListening(false);
        };
        recognitionRef.current = recognition;
        setError('');
        setIsListening(true);
        try {
            recognition.start();
        }
        catch (cause) {
            recognitionRef.current = null;
            setIsListening(false);
            setError(cause instanceof Error ? cause.message : 'Could not start voice input.');
        }
    };
    const speakMessage = (text) => {
        if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') {
            setError('Speech playback is not supported in this browser.');
            return;
        }
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = language;
        window.speechSynthesis.speak(utterance);
    };
    return (_jsxs("div", { className: "fixed right-4 bottom-24 z-[1100] flex flex-col items-end gap-3 md:bottom-6", children: [isOpen && (_jsxs("section", { "aria-label": "ReLife chat assistant", className: "animate-scale-in flex h-[min(34rem,calc(100dvh-10rem))] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0a101d]/95 shadow-glass backdrop-blur-xl", children: [_jsxs("header", { className: "flex items-center gap-3 border-b border-white/8 bg-white/[0.025] px-4 py-3", children: [_jsx("span", { className: "flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500/25 to-emerald-500/25 text-cyan-200 ring-1 ring-cyan-400/30", children: _jsx(Bot, { className: "h-5 w-5", "aria-hidden": "true" }) }), _jsxs("span", { className: "min-w-0 flex-1", children: [_jsx("span", { className: "block text-sm font-bold text-white", children: "ReLife" }), _jsx("span", { className: "block text-[11px] text-slate-400", children: "Flood safety assistant" })] }), _jsx("label", { className: "sr-only", htmlFor: "relife-language", children: "Chat language" }), _jsxs("select", { id: "relife-language", value: language, onChange: (event) => setLanguage(event.target.value), disabled: isLoadingLanguages || languages.length === 0, className: "max-w-28 rounded-lg border border-white/10 bg-[#111a2e] px-2 py-1.5 text-xs text-slate-200 disabled:opacity-50", children: [languages.length === 0 && _jsx("option", { value: "en", children: "English" }), languages.map((item) => (_jsx("option", { value: item.code, children: item.name }, item.code)))] }), _jsx("button", { type: "button", onClick: closeChat, "aria-label": "Close ReLife chat", className: "flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/8 hover:text-white", children: _jsx(X, { className: "h-4 w-4", "aria-hidden": "true" }) })] }), _jsxs("div", { className: "flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 py-4", role: "log", "aria-live": "polite", "aria-label": "Chat messages", children: [messages.length === 0 && (_jsxs("div", { className: "my-auto rounded-2xl border border-cyan-400/15 bg-cyan-400/[0.05] p-4 text-center", children: [_jsx("p", { className: "text-sm font-semibold text-slate-100", children: "Hi, I\u2019m ReLife." }), _jsx("p", { className: "mt-1 text-xs leading-relaxed text-slate-400", children: "Ask me about flood safety, finding shelters, or what to do in an emergency." }), isLoadingLanguages && (_jsxs("span", { className: "mt-3 inline-flex items-center gap-2 text-[11px] text-cyan-200", children: [_jsx(LoaderCircle, { className: "h-3.5 w-3.5 animate-spin", "aria-hidden": "true" }), "Loading languages\u2026"] }))] })), messages.map((message) => (_jsxs("div", { className: `max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${message.role === 'user'
                                    ? 'self-end rounded-br-md bg-cyan-400/15 text-cyan-50 ring-1 ring-cyan-300/15'
                                    : 'self-start rounded-bl-md bg-white/[0.06] text-slate-200'}`, children: [message.text, message.role === 'assistant' && (_jsx("button", { type: "button", onClick: () => speakMessage(message.text), "aria-label": "Read response aloud", title: "Read aloud", className: "ml-2 inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-400 transition hover:bg-white/10 hover:text-cyan-200", children: _jsx(Volume2, { className: "h-3.5 w-3.5", "aria-hidden": "true" }) }))] }, message.id))), isSending && (_jsxs("span", { className: "inline-flex items-center gap-2 self-start rounded-2xl bg-white/[0.06] px-3.5 py-2.5 text-xs text-slate-400", children: [_jsx(LoaderCircle, { className: "h-3.5 w-3.5 animate-spin", "aria-hidden": "true" }), "ReLife is responding\u2026"] })), _jsx("div", { ref: messagesEndRef })] }), error && (_jsx("p", { role: "status", className: "mx-3 mb-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-[11px] leading-relaxed text-amber-200", children: error })), _jsxs("form", { onSubmit: (event) => void sendMessage(event), className: "flex items-center gap-2 border-t border-white/8 p-3", children: [_jsx("label", { className: "sr-only", htmlFor: "relife-message", children: "Message ReLife" }), _jsx("input", { id: "relife-message", value: draft, onChange: (event) => setDraft(event.target.value), maxLength: 500, placeholder: "Ask ReLife\u2026", autoComplete: "off", className: "h-10 min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs text-white placeholder:text-slate-500" }), _jsx("button", { type: "button", onClick: toggleVoiceInput, "aria-label": isListening ? 'Stop voice input' : 'Start voice input', "aria-pressed": isListening, title: isListening ? 'Listening…' : 'Speak your message', className: `flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 transition ${isListening
                                    ? 'bg-rose-500/20 text-rose-200 ring-rose-400/40'
                                    : 'bg-white/[0.04] text-slate-300 ring-white/10 hover:bg-white/10 hover:text-cyan-200'}`, children: _jsx(Mic, { className: "h-4 w-4", "aria-hidden": "true" }) }), _jsx("button", { type: "submit", disabled: !draft.trim() || isSending, "aria-label": "Send message", className: "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-400 text-slate-950 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40", children: _jsx(Send, { className: "h-4 w-4", "aria-hidden": "true" }) })] })] })), _jsx("button", { type: "button", onClick: () => (isOpen ? closeChat() : setIsOpen(true)), "aria-label": isOpen ? 'Close ReLife chat' : 'Open ReLife chat', "aria-expanded": isOpen, className: "group flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-cyan-400 text-slate-950 shadow-[0_8px_28px_rgba(34,211,238,0.28)] transition hover:scale-105 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-200", children: isOpen ? _jsx(X, { className: "h-5 w-5", "aria-hidden": "true" }) : _jsx(MessageCircle, { className: "h-5 w-5", "aria-hidden": "true" }) })] }));
}
