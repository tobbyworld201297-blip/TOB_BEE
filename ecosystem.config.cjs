module.exports = {
  apps: [{
    name: "tobbee",
    cwd: __dirname,
    script: "./node_modules/vinext/dist/cli.js",
    args: "start --hostname 127.0.0.1 --port 3000",
    node_args: "--env-file-if-exists=.env",
    interpreter: "node",
    instances: 1,
    exec_mode: "fork",
    watch: false,
    autorestart: true,
    max_memory_restart: "650M",
    env: { NODE_ENV: "production" }
  }]
};
