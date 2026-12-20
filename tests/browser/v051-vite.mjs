import config from '../../vite.config.ts';

// Keep local credentials outside browser QA.
export default (env) => ({ ...config(env), envDir: false });
