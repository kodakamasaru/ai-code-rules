#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { env } from 'node:process';
import { notReviewed } from './reviewed.mjs';
import { readTranscript } from './transcript.mjs';

const NOT_SENT =
  'iPhone への通知をまだ送っていない。PushNotification を 1 回呼ぶ（無ければ先に ToolSearch で select:PushNotification）。文は 1 行・200 字まで、進んだ事か、してほしい事を先に。個人の話は入れない。Not sent と返ってもよい。返事の文はもう届いているので、書き直さない。';
const NOT_REVIEWED =
  'マージを頼んでいるが、今の先頭を別の目が通していない。審査の後に直したら、直した所だけでも再審査に出す。通ったら、審査役が最後の行に「審査済み <先頭 7 桁> マージしてよい」と書く。それまでは「マージは待ってください」と伝え直す。';

const {
  stop_hook_active: isSecond,
  transcript_path: path,
  last_assistant_message: reply,
} = JSON.parse(readFileSync(0, 'utf8'));
if (!isSecond) {
  const { reports, usedNow } = readTranscript(path);
  const isCloud = env.CLAUDE_CODE_REMOTE === 'true';
  const unseen = notReviewed(reply ?? '', reports);
  const reasons = [
    ...(isCloud || usedNow.includes('PushNotification') ? [] : [NOT_SENT]),
    ...(unseen.length ? [[NOT_REVIEWED, ...unseen.map((one) => `- ${one}`)].join('\n')] : []),
  ];
  if (reasons.length) console.log(JSON.stringify({ decision: 'block', reason: reasons.join('\n\n') }));
}
