require('./env'); // يقرأ .env
const { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder, EmbedBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, PermissionFlagsBits, ChannelType, MessageFlags } = require('discord.js');

const SITE = process.env.SITE_URL || 'https://ahmadds.qzz.io';
const EPH = MessageFlags.Ephemeral;

const commands = [
  new SlashCommandBuilder().setName('embed').setDescription('أنشئ Embed وانشره بروم').setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addChannelOption(o => o.setName('channel').setDescription('الروم (افتراضياً الروم الحالي)').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)),
  new SlashCommandBuilder().setName('about').setDescription('معلومات عن البوت'),
];

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const input = (id, label, style, req, max, ph) => new ActionRowBuilder().addComponents(ph ? new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(style).setRequired(req).setMaxLength(max).setPlaceholder(ph) : new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(style).setRequired(req).setMaxLength(max));

/* يبني الـ Embed من قيم النموذج ويرجع { embed } أو { error } */
function build(v) {
  const title = (v.title || '').trim(), description = (v.description || '').trim(), color = (v.color || '').trim(), image = (v.image || '').trim(), footer = (v.footer || '').trim();
  if (!title && !description) return { error: 'لازم تكتب عنوان أو وصف على الأقل.' };
  if (color && !/^#?[0-9a-f]{6}$/i.test(color)) return { error: 'اللون لازم HEX من 6 خانات مثل 5865F2.' };
  if (image && !/^https:\/\/[^\s]+$/i.test(image)) return { error: 'رابط الصورة لازم يبدأ بـ https:// وبدون مسافات.' };
  const e = new EmbedBuilder().setColor(color ? parseInt(color.replace('#', ''), 16) : 0x5865f2);
  if (title) e.setTitle(title);
  if (description) e.setDescription(description);
  if (image) e.setImage(image);
  if (footer) e.setFooter({ text: footer });
  return { embed: e };
}

async function onCommand(i) {
  if (i.commandName === 'about') return i.reply({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle('🧩 Embed Builder Bot v1.0.0').setDescription(`بوت مفتوح المصدر من **LNMX**.\nالمزيد من بوتات ديسكورد والأكواد الجاهزة: ${SITE}`)] });
  const ch = i.options.getChannel('channel') || i.channel;
  const modal = new ModalBuilder().setCustomId(`emb:${ch.id}`).setTitle('إنشاء Embed').addComponents(
    input('title', 'العنوان', TextInputStyle.Short, false, 256),
    input('description', 'الوصف', TextInputStyle.Paragraph, false, 4000, 'يدعم تنسيق ديسكورد: **عريض** و *مائل*'),
    input('color', 'اللون (HEX)', TextInputStyle.Short, false, 7, '5865F2'),
    input('image', 'رابط صورة (https)', TextInputStyle.Short, false, 500),
    input('footer', 'التذييل', TextInputStyle.Short, false, 200));
  return i.showModal(modal);
}

async function onModal(i) {
  if (!i.customId.startsWith('emb:')) return;
  const r = build({ title: i.fields.getTextInputValue('title'), description: i.fields.getTextInputValue('description'), color: i.fields.getTextInputValue('color'), image: i.fields.getTextInputValue('image'), footer: i.fields.getTextInputValue('footer') });
  if (r.error) return i.reply({ content: `❌ ${r.error}`, flags: EPH });
  const ch = await client.channels.fetch(i.customId.slice(4)).catch(() => null);
  if (!ch || !ch.isTextBased() || !ch.guild) return i.reply({ content: '❌ ما قدرت أوصل للروم.', flags: EPH });
  if (!ch.permissionsFor(i.member)?.has(PermissionFlagsBits.SendMessages)) return i.reply({ content: '❌ ما عندك صلاحية الإرسال بهذا الروم.', flags: EPH });
  if (!ch.permissionsFor(ch.guild.members.me)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) return i.reply({ content: '❌ البوت يحتاج صلاحيات: عرض القناة، إرسال الرسائل، تضمين الروابط بهذا الروم.', flags: EPH });
  await ch.send({ embeds: [r.embed], allowedMentions: { parse: [] } });
  return i.reply({ content: `✅ تم النشر في ${ch}`, flags: EPH });
}

client.on('interactionCreate', i => {
  const run = i.isChatInputCommand() ? onCommand(i) : i.isModalSubmit() ? onModal(i) : null;
  if (run) run.catch(e => { console.error(e); if (!i.replied && !i.deferred) i.reply({ content: 'صار خطأ، جرّب مرة ثانية.', flags: EPH }).catch(() => {}); });
});
client.once('ready', async () => {
  await new REST().setToken(process.env.DISCORD_TOKEN).put(Routes.applicationCommands(client.user.id), { body: commands.map(c => c.toJSON()) });
  console.log(`Ready: ${client.user.tag} — more bots & code: ${SITE}`);
});

module.exports = { build, onCommand, onModal, client };
if (require.main === module) {
  if (!process.env.DISCORD_TOKEN) throw new Error('ضع DISCORD_TOKEN في ملف .env');
  client.login(process.env.DISCORD_TOKEN);
}
