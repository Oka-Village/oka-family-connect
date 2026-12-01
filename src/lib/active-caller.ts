type ActiveCallerReader = {
  rpc: (name: "caller_is_not_suspended") => PromiseLike<{ data: boolean | null; error: unknown }>;
};

/** Fail closed before event mutations or privileged account deletion. */
export async function assertActiveCaller(client: ActiveCallerReader): Promise<void> {
  const { data, error } = await client.rpc("caller_is_not_suspended");
  if (error || data !== true) throw new Error("Your account cannot make this change.");
}