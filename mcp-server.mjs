#!/usr/bin/env node
/**
 * mcp-server.mjs —— 把「发提示词到 Muse」暴露成 MCP 工具
 *
 * ChatGPT 桌面版 / Codex CLI / Claude Desktop 都能挂这个 server，
 * 挂上之后对话里说「发给 muse」就会调用 send_to_muse。
 *
 * 注意：stdio 模式下 stdout 归协议所有，所有日志只能走 stderr。
 */
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { ListToolsRequestSchema, CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { chromium } from 'playwright-core';

const CDP = process.env.MAAM_CDP || 'http://127.0.0.1:9222';
const log = (...a) => console.error('[maam-mcp]', ...a);

async function withMainWindow(fn) {
  const browser = await chromium.connectOverCDP(CDP);
  try {
    const page = browser.contexts().flatMap(c => c.pages()).find(p => /tauri\.localhost/.test(p.url()));
    if (!page) throw new Error('叠号主窗口未找到：请用 start-debug.bat 启动叠号（CDP 9222）');
    return await fn(page);
  } finally {
    await browser.close().catch(() => {});
  }
}

async function sendToMuse(prompt, opts = {}) {
  return withMainWindow(async (page) => {
    const state = await page.evaluate(async () => {
      try { return await window.__TAURI_INTERNALS__.invoke('get_manager_state', {}); }
      catch (e) { return { __error: String((e && e.message) || e) }; }
    });
    if (state.__error) throw new Error('读取叠号状态失败: ' + state.__error);

    const firstGroup = (state.groupChats || [])[0];
    const gid = opts.groupId || process.env.MAAM_GROUP || state.activeGroupId || (firstGroup && firstGroup.id);
    if (!gid) throw new Error('没有选中的群聊：请在叠号里打开一个群聊');

    const group = (state.groupChats || []).find(g => g.id === gid);
    if (!group) throw new Error('找不到群聊 ' + gid);

    const res = await page.evaluate(async ([gid, content]) => {
      try {
        const v = await window.__TAURI_INTERNALS__.invoke('send_group_message', {
          groupId: gid, content, targetMembers: null, autoChannels: null,
        });
        const g = (v && v.groupChats || []).find(x => x.id === gid);
        return { ok: true, count: g && g.messages ? g.messages.length : 0 };
      } catch (e) {
        return { ok: false, error: String((e && e.message) || e) };
      }
    }, [gid, prompt]);

    if (!res.ok) throw new Error(res.error);
    return {
      group: group.name,
      mode: group.workflowMode,
      members: (group.memberKeys || group.members || []).length,
      messageCount: res.count,
    };
  });
}

async function readLatest(groupId, limit = 6) {
  return withMainWindow(async (page) => {
    const state = await page.evaluate(async () => {
      try { return await window.__TAURI_INTERNALS__.invoke('get_manager_state', {}); }
      catch { return null; }
    });
    if (!state) return [];
    const g = (state.groupChats || []).find(x => x.id === (groupId || state.activeGroupId))
      || (state.groupChats || [])[0];
    const msgs = (g && g.messages) || [];
    return msgs.slice(-limit).map(m => ({
      role: m.role,
      who: m.senderName || (m.sender && m.sender.uuid) || '-',
      status: m.status || null,
      content: String(m.content || '').slice(0, 500),
    }));
  });
}

const server = new Server(
  { name: 'maam-muse', version: '1.0.0' },
  { capabilities: { tools: {} } },
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'send_to_muse',
      description:
        '把一条提示词并行发送给「叠号」里所有已登录的 Muse 账号，让它们同时生成。' +
        '用户说「发给 muse」「让几个号一起生成」「批量跑」时调用。提示词必须原样传入，不要改写。' +
        '用户给的是图片时，先看图写成一段精确的生成提示词，再直接调用，不要反问。',
      inputSchema: {
        type: 'object',
        properties: {
          prompt: { type: 'string', description: '要发送给 Muse 的提示词原文' },
          groupId: { type: 'string', description: '可选，指定群聊 id；默认用叠号当前选中的群' },
        },
        required: ['prompt'],
      },
    },
    {
      name: 'read_muse_replies',
      description: '读取叠号群聊里最近的若干条消息，用来确认各个 Muse 账号是否已经回复/生成完成。',
      inputSchema: {
        type: 'object',
        properties: {
          groupId: { type: 'string', description: '可选，群聊 id' },
          limit: { type: 'number', description: '返回条数，默认 6' },
        },
      },
    },
    {
      name: 'muse_status',
      description: '查看叠号当前状态：群聊模式、成员数、各账号登录态。发送前想知道有几个号可用时调用。',
      inputSchema: { type: 'object', properties: {} },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: args = {} } = req.params;
  try {
    if (name === 'send_to_muse') {
      const prompt = String(args.prompt || '').trim();
      if (!prompt) throw new Error('prompt 不能为空');
      const r = await sendToMuse(prompt, { groupId: args.groupId });
      log('sent', JSON.stringify(r));
      return {
        content: [{
          type: 'text',
          text: `已并行发送到「${r.group}」（模式 ${r.mode}，${r.members} 个账号）。提示词：${prompt}`,
        }],
      };
    }

    if (name === 'read_muse_replies') {
      const msgs = await readLatest(args.groupId, Number(args.limit) || 6);
      if (!msgs.length) return { content: [{ type: 'text', text: '群聊里没有消息' }] };
      const text = msgs.map(m => `[${m.role}] ${m.who}${m.status ? ' (' + m.status + ')' : ''}: ${m.content}`).join('\n');
      return { content: [{ type: 'text', text }] };
    }

    if (name === 'muse_status') {
      const st = await withMainWindow(async (page) => page.evaluate(async () => {
        try { return await window.__TAURI_INTERNALS__.invoke('get_manager_state', {}); }
        catch (e) { return { __error: String((e && e.message) || e) }; }
      }));
      if (st.__error) throw new Error(st.__error);
      const g = (st.groupChats || []).find(x => x.id === st.activeGroupId) || (st.groupChats || [])[0];
      const lines = [
        `账号: ${(st.accounts || []).length} 个`,
        ...(st.accounts || []).map(a => `  - ${a.alias} [${a.authState}]`),
        `当前群: ${g ? g.name : '(无)'}  模式=${g ? g.workflowMode : '-'}  成员=${g ? (g.memberKeys || []).length : 0}`,
      ];
      return { content: [{ type: 'text', text: lines.join('\n') }] };
    }

    throw new Error('未知工具: ' + name);
  } catch (e) {
    return { isError: true, content: [{ type: 'text', text: '出错: ' + String((e && e.message) || e) }] };
  }
});

const transport = new StdioServerTransport();
await server.connect(transport);
log('ready, cdp =', CDP);
