import { tr } from '../i18n/i18n';

export const APP_VERSION = '1.1.0';
export const APP_VERSION_ALTITUDE_M = 1100;

export function getAppVersionCodename(): string {
    return tr('Gipfel-Flow', 'Summit Flow');
}

export function getAppVersionTooltip(): string {
    return tr(
        `Rush & Rest v${APP_VERSION} „${getAppVersionCodename()}“ · 100 Etappen · 20 Wahrzeichen · 34 Foto-Motive`,
        `Rush & Rest v${APP_VERSION} "${getAppVersionCodename()}" · 100 Stages · 20 Landmarks · 34 Field Guide Motifs`
    );
}

/**
 * Renders a handcrafted hanging Alpine wooden Wanderweg fingerpost version plaque
 * (red-white-red hiking blaze + brass rivets + playful altitude matching v1.4.0 = 1.400m!).
 */
export function renderAlpineVersionPlaque(): string {
    const codename = getAppVersionCodename();
    const tooltip = getAppVersionTooltip();
    const altDisplay = tr('1.400 M', '1,400 M');
    return `
        <div class="version-sign-hanger" title="${tooltip}">
            <span class="version-chain version-chain--l"></span>
            <span class="version-chain version-chain--r"></span>
            <div class="version-trail-sign" id="app-version-badge">
                
                <span class="version-num">v${APP_VERSION}</span>
                <span class="version-sep">·</span>
                <span class="version-codename">„${codename}“</span>
                <span class="version-alt">⛰️ ${altDisplay}</span>
            </div>
        </div>
    `;
}

/**
 * Compact inline brass version badge for the Welcome title screen.
 */
export function renderWelcomeVersionPill(): string {
    const codename = getAppVersionCodename();
    return `
        <div class="version-welcome-pill" id="welcome-version-badge" title="${getAppVersionTooltip()}">
            <span class="version-blaze version-blaze--sm" aria-hidden="true">
                <span style="background:#d93829"></span>
                <span style="background:#f8fafc"></span>
                <span style="background:#d93829"></span>
            </span>
            <span>v${APP_VERSION} · „${codename}“</span>
        </div>
    `;
}
