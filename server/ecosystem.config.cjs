// pm2 process file for the VPS. From /opt/peakly-proxy:
//   pm2 start ecosystem.config.cjs
//   pm2 save
//
// Log rotation is a pm2 module, not an npm dependency of this app:
//   pm2 install pm2-logrotate
//   pm2 set pm2-logrotate:max_size 10M
//   pm2 set pm2-logrotate:retain 7
//   pm2 set pm2-logrotate:compress true
//   pm2 set pm2-logrotate:rotateInterval '0 0 * * *'

module.exports = {
  apps: [
    {
      name: 'peakly-proxy',
      script: 'proxy.js',
      cwd: '/opt/peakly-proxy',
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '700M',
      time: true,
      merge_logs: true,
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      error_file: '/root/.pm2/logs/peakly-proxy-error.log',
      out_file: '/root/.pm2/logs/peakly-proxy-out.log',
    },
  ],
};
