import worker from "../../worker/index.ts";
export const onRequest = ({ request, env }) => worker.fetch(request, env);
