import { dueSources, ingestSource, listEnabledSources } from "@news-reader/feeds";
import type { IngestEnv } from "@news-reader/feeds";

// A message names a source. The consumer reads the row again, so a source
// edited or disabled after it was queued is checked as it is now.
interface SourceMessage {
  id: number;
}

// The most messages one `sendBatch` call accepts.
const SEND_LIMIT = 100;

export default {
  async scheduled(
    controller: ScheduledController,
    env: Pick<Env, "DB"> & { FEED_QUEUE: Queue<SourceMessage> },
  ) {
    const due = dueSources(await listEnabledSources(env.DB), controller.scheduledTime);

    for (let i = 0; i < due.length; i += SEND_LIMIT) {
      const messages = due.slice(i, i + SEND_LIMIT).map(({ id }) => ({ body: { id } }));
      // oxlint-disable-next-line no-await-in-loop
      await env.FEED_QUEUE.sendBatch(messages);
    }

    console.log(`Dispatched ${due.length} sources`);
  },

  async queue(batch: MessageBatch<SourceMessage>, env: IngestEnv) {
    for (const message of batch.messages) {
      try {
        // oxlint-disable-next-line no-await-in-loop
        await ingestSource(message.body.id, env);
        message.ack();
      } catch {
        // `ingestSource` has logged and recorded it. Only a database write
        // rejects, and stored articles are ignored on the next delivery.
        message.retry();
      }
    }
  },
};
