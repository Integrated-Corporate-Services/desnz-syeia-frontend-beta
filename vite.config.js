import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const applySecurityHeaders = (res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=(), payment=()');
};

const securityHeadersPlugin = () => ({
    name: 'security-headers',
    configureServer(server) {
        server.middlewares.use((req, res, next) => {
            applySecurityHeaders(res);
            next();
        });
    },
    configurePreviewServer(server) {
        server.middlewares.use((req, res, next) => {
            applySecurityHeaders(res);
            next();
        });
    },
});

// GOV.UK Frontend CSS loads GDS Transport from /assets/fonts, which Vite does not copy from node_modules.
// Serve the package's own font files in dev and add them to the build, so none are committed.
const govukFontsPlugin = () => {
    const fontsDir = path.resolve('node_modules/govuk-frontend/dist/govuk/assets/fonts');
    const fonts = readdirSync(fontsDir);
    return {
        name: 'govuk-fonts',
        configureServer(server) {
            server.middlewares.use('/assets/fonts', (req, res, next) => {
                const font = fonts.find((name) => name === req.url.slice(1).split('?')[0]);
                if (!font) return next();
                res.setHeader('Content-Type', `font/${path.extname(font).slice(1)}`);
                res.end(readFileSync(path.join(fontsDir, font)));
            });
        },
        generateBundle() {
            fonts.forEach((font) => this.emitFile({
                type: 'asset',
                fileName: `assets/fonts/${font}`,
                source: readFileSync(path.join(fontsDir, font)),
            }));
        },
    };
};

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), '');
    const isProduction = mode === 'production';
    
    return {
        base: env.VITE_ROUTER_BASENAME || '/',
        plugins: [react(), securityHeadersPlugin(), govukFontsPlugin()],
        
        define: {
            ...(isProduction && {
                '__REACT_DEVTOOLS_GLOBAL_HOOK__': JSON.stringify({ isDisabled: true }),
                'process.env.NODE_ENV': JSON.stringify('production')
            })
        },
        
        css: {
            preprocessorOptions: {
                scss: {
                    quietDeps: true,
                    silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'slash-div', 'mixed-decls'],
                }
            }
        },
        build: {
            minify: 'terser',
            terserOptions: {
                compress: {
                    drop_console: isProduction,
                    drop_debugger: true,
                    pure_funcs: isProduction ? [
                        'console.log',
                        'console.info',
                        'console.debug',
                        'console.trace',
                    ] : [],
                    dead_code: true,
                    unused: true,
                },
                mangle: {
                    reserved: [],
                },
                format: {
                    comments: false,
                },
            },
            sourcemap: isProduction ? false : true,
            chunkSizeWarningLimit: 1000,
        },
        test: {
            environment: 'jsdom',
            globals: true,
            setupFiles: './src/test/setup.ts',
            // Apply CPO styles in tests so colour regressions (e.g. SYEIA-2941 Remove) are caught.
            css: { include: [/src\/features\/CPO\/styles\/cpo\.css$/] },
        },
        server: {
            host: true,
            port: 5173,
            open: true,
            proxy: {
                '/csrf-token': {
                    target: env.VITE_API_URL,
                    changeOrigin: true,
                },
                '/invites': {
                    target: env.VITE_API_URL,
                    changeOrigin: true,
                },
                '/api': {
                    target: env.VITE_API_URL,
                    changeOrigin: true,
                },
                '/auth': {
                    target: env.VITE_API_URL,
                    changeOrigin: true,
                },
                '/cookies/preferences': {
                    target: env.VITE_API_URL,
                    changeOrigin: true,
                },
                '/cookies/withdraw': {
                    target: env.VITE_API_URL,
                    changeOrigin: true,
                },
                '/cookies/catalog': {
                    target: env.VITE_API_URL,
                    changeOrigin: true,
                },
            },
            allowedHosts: [
                "dev.syeia.energysecurity.gov.uk",
                "staging.syeia.energysecurity.gov.uk",
                "submit-your-energy-infrastructure-application.service.gov.uk",
                "www.submit-your-energy-infrastructure-application.service.gov.uk",
            ],
        },
    };
});