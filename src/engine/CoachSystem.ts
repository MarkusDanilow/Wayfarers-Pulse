import type { CoachTip, WeatherType } from '../domain/types';
import type { Player } from '../entities/Player';
import { tr } from '../i18n/i18n';
import type { SaveRepository } from '../persistence/SaveRepository';

/**
 * Evaluates contextual Wander-Coach onboarding triggers and manual [H] help tips,
 * persisting seen tip IDs through SaveRepository.
 */
export class CoachSystem {
    private readonly seenTips: Set<string>;
    private readonly saveRepo: SaveRepository;

    constructor(saveRepo: SaveRepository) {
        this.saveRepo = saveRepo;
        this.seenTips = saveRepo.loadSeenCoachTips();
    }

    public hasSeen(tipId: string): boolean {
        return this.seenTips.has(tipId);
    }

    public markSeen(tipId: string): void {
        this.seenTips.add(tipId);
        this.saveRepo.saveSeenCoachTips(this.seenTips);
    }

    public resetAll(): void {
        this.seenTips.clear();
        this.saveRepo.clearSeenCoachTips();
    }

    public getManualHelpTip(player: Player): CoachTip {
        if (player.heartRate >= 165) {
            return {
                id: 'manual_hr',
                icon: '💓',
                title: tr('PULS ZU HOCH (>168 BPM)!', 'HEART RATE TOO HIGH (>168 BPM)!'),
                bullet1: tr('Deine Muskeln übersäuern gerade stark.', 'Your leg muscles are accumulating lactate rapidly.'),
                bullet2: tr('Deine Maximal-Ausdauer (MAX %) sinkt doppelt so schnell!', 'Your maximum stamina cap (MAX %) drops twice as fast!'),
                actionRule: tr('MAUSRAD runterdrehen (60%) oder [1] Wasser trinken!', 'Scroll DOWN (60%) or press [1] to drink water!'),
                borderCol: '#ff6b5b'
            };
        }
        if (player.currentSlope >= 5) {
            return {
                id: 'manual_up',
                icon: '⛰️',
                title: tr('STEIGUNG VORAUS!', 'CLIMB AHEAD!'),
                bullet1: tr('Hoher Krafteinsatz am Berg frisst extrem viel Ausdauer.', 'High effort on steep inclines drains stamina exponentially.'),
                bullet2: tr('Mit 60–70% Kraft sparst du über die Hälfte deiner Energie!', 'At 60–70% effort you save over half your energy!'),
                actionRule: tr('Am Berg immer per MAUSRAD auf 60–70% runterschalten!', 'Lower your effort to 60–70% on climbs!'),
                borderCol: '#ffd166'
            };
        }
        return {
            id: 'manual_general',
            icon: '🥾',
            title: tr('STEUERUNG AUF EINEN BLICK', 'CONTROLS AT A GLANCE'),
            bullet1: tr('🖱️ MAUSRAD oder ↑ / ↓ (W/S) = Tempo & Puls steuern (Ebene 80%, Berg 65%)', '🖱️ WHEEL or ↑ / ↓ (W/S) = Effort & Pulse (Flat 80%, Climb 65%)'),
            bullet2: tr('[1] Wasser • [2] Riegel • [3] Jacke • [4] Pflaster • [H] Handy • [F] Foto • [I] Hilfe', '[1] Water • [2] Snack • [3] Jacket • [4] Plaster • [H] Phone • [F] Photo • [I] Guide'),
            actionRule: tr('[SPACE] an Quellen, Gipfeln, Burgen, Beeren & bei Hilfesuchenden!', '[SPACE] at springs, summits, ruins, berries & helping hikers!'),
            borderCol: '#a3d977'
        };
    }

    public evaluateContextualTip(currentDistKm: number, player: Player, weather: WeatherType): CoachTip | null {
        if (currentDistKm >= 0.12 && currentDistKm < 0.35 && !this.hasSeen('tip_welcome_wheel')) {
            return {
                id: 'tip_welcome_wheel',
                icon: '🥾',
                title: tr('DAS MAUSRAD IST DEINE SCHALTUNG', 'THE MOUSE WHEEL IS YOUR GEARBOX'),
                bullet1: tr('Mit dem MAUSRAD (oder ↑ / ↓ bzw. W / S) regelst du deinen Krafteinsatz (30% – 200%).', 'Adjust your effort (30% – 200%) anytime using the wheel or ↑ / ↓ (W / S).'),
                bullet2: tr('Achte oben links auf deinen Puls (BPM) und rechts auf die Steigung (%).', 'Watch your heart rate (BPM) top-left and the trail slope (%) top-right.'),
                actionRule: tr('Ebene: 75–85% Kraft  •  Am Berg: runter auf 65%!', 'Flat: 75–85% Effort  •  Steep climbs: downshift to 65%!'),
                borderCol: '#a3d977'
            };
        }

        if (player.currentSlope >= 7.5 && player.targetEffort > 0.75 && !this.hasSeen('tip_uphill_pacing')) {
            return {
                id: 'tip_uphill_pacing',
                icon: '⛰️',
                title: tr('BERG VORAUS: RUNTERSCHALTEN!', 'STEEP CLIMB: DOWNSHIFT!'),
                bullet1: tr('Mit >80% Kraft am Berg explodiert dein Energieverbrauch.', 'Pushing >80% effort uphill causes stamina drain to skyrocket.'),
                bullet2: tr('Schaltest du zurück, bist du kaum langsamer, sparst aber 50% Kraft!', 'Easing off keeps pace steady while saving 50% of your stamina!'),
                actionRule: tr('Drehe das MAUSRAD jetzt auf 60–70% herunter!', 'Scroll down to 60–70% effort now!'),
                borderCol: '#ffd166'
            };
        }

        if (player.heartRate >= 166 && !this.hasSeen('tip_redline_pulse')) {
            return {
                id: 'tip_redline_pulse',
                icon: '💓',
                title: tr('PULS IM ROTEN BEREICH (>168 BPM)!', 'HEART RATE REDLINE (>168 BPM)!'),
                bullet1: tr('Der Bildschirmrand pocht rot – deine Beine übersäuern!', 'Your screen pulses red — lactate is building up fast!'),
                bullet2: tr('Im roten Bereich verschleißt deine MAX-Ausdauer doppelt so schnell.', 'In the redline zone your MAX stamina cap erodes twice as fast.'),
                actionRule: tr('MAUSRAD runterdrehen oder [1] Wasser trinken (-8 BPM)!', 'Lower effort or press [1] to drink water (-8 BPM)!'),
                borderCol: '#ff6b5b'
            };
        }

        if (player.currentSlope <= -4.0 && player.currentSlope >= -9.0 && currentDistKm > 0.35 && !this.hasSeen('tip_downhill_recovery')) {
            return {
                id: 'tip_downhill_recovery',
                icon: '📉',
                title: tr('LEICHT BERGAB = GRATIS-ERHOLUNG!', 'GENTLE DESCENT = FREE RECOVERY!'),
                bullet1: tr('Zwischen -3% und -9% Gefälle rollen deine Beine locker.', 'On -3% to -9% descents your legs roll smoothly and recover stamina.'),
                bullet2: tr('Ab -10% Steilabstieg („BREMSEN!“) kostet es wieder Muskelkraft.', 'Steeper drops beyond -10% ("BRAKE!") require heavy braking effort.'),
                actionRule: tr('Lass es bei leichtem Gefälle entspannt rollen!', 'Relax and cruise on gentle downhills!'),
                borderCol: '#8cb369'
            };
        }

        if ((weather === 'RAIN' || weather === 'STORM') && !player.isWearingRainJacket && !this.hasSeen('tip_rain_jacket')) {
            return {
                id: 'tip_rain_jacket',
                icon: '🌧️',
                title: tr('ES REGNET: JACKE ANZIEHEN!', 'RAIN STARTING: PUT ON JACKET!'),
                bullet1: tr('Ohne Jacke kühlst du aus und nasse Socken erzeugen schnell Blasen.', 'Without a shell you get chilled and wet socks cause rapid blisters.'),
                bullet2: tr('Wichtig: Bei Sonne wieder ausziehen, sonst droht Hitzestau!', 'Remember to take it off in sunshine to avoid overheating!'),
                actionRule: tr('Drücke jetzt Taste [3] für deine Regenjacke!', 'Press [3] now to put on your rain jacket!'),
                borderCol: '#7cd1ff'
            };
        }

        if (player.blisterRisk >= 48 && !this.hasSeen('tip_blister_prevention')) {
            return {
                id: 'tip_blister_prevention',
                icon: '🩹',
                title: tr('REIBUNG IM SCHUH STEIGT!', 'SHOE FRICTION RISING!'),
                bullet1: tr('Bei 100% Reibung entsteht eine schmerzhafte Blase am Fuß.', 'At 100% friction a painful foot blister slows you down.'),
                bullet2: tr('Ein Pflaster heilt sofort und schützt dich für 2,5 KM vor Reibung.', 'A blister plaster heals instantly and shields you for 2.5 KM.'),
                actionRule: tr('Drücke [4], um vorsorglich ein Pflaster zu kleben!', 'Press [4] to apply a preventive plaster!'),
                borderCol: '#ffd166'
            };
        }

        return null;
    }
}
