import { classifySource, dueSources, listEnabledSources, processSource } from "@news-reader/feeds";
import type { DecisionModel, Source } from "@news-reader/feeds";

// The most messages one `sendBatch` call accepts.
const SEND_LIMIT = 100;

export default {
  async scheduled(
    controller: ScheduledController,
    env: Pick<Env, "DB"> & { FEED_QUEUE: Queue<Source> },
  ) {
    const due = dueSources(await listEnabledSources(env.DB), controller.scheduledTime);

    for (let i = 0; i < due.length; i += SEND_LIMIT) {
      const messages = due.slice(i, i + SEND_LIMIT).map((source) => ({ body: source }));
      // oxlint-disable-next-line no-await-in-loop
      await env.FEED_QUEUE.sendBatch(messages);
    }

    console.log(`Dispatched ${due.length} sources`);
  },

  async queue(
    batch: MessageBatch<Source>,
    env: Pick<Env, "DB" | "IMAGES"> & { AI: DecisionModel; OPENALEX_API_KEY?: string },
  ) {
    for (const message of batch.messages) {
      try {
        // oxlint-disable-next-line no-await-in-loop
        await processSource(message.body, env.DB, env.IMAGES, {
          openAlex: env.OPENALEX_API_KEY,
        });
        // oxlint-disable-next-line no-await-in-loop
        await classifySource(message.body, env.DB, env.AI);
        message.ack();
      } catch {
        // `processSource` has logged and recorded it. Only a database write
        // rejects, and stored articles are ignored on the next delivery.
        message.retry();
      }
    }
  },
};
