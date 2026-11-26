from sm2data.values import perk_values


def _perk(application, **extra):
    return {"type": {"application": application, **extra}}


def test_direct_link_keeps_linked_prefix():
    perks = {
        "A": _perk({"perkLink": "H", "__type": "PerkApplicationAttachPerk"}),
        "H": _perk({"healPercent": 30}),
    }
    assert perk_values("A", perks)["linked.application.healPercent"] == 30


def test_composite_links_are_followed_per_application():
    # Unmatched Zeal 16.0: one team helper per enemy tier.
    perks = {
        "Z": _perk(
            {
                "applications": {
                    "AttachExtremis": {"perkLink": "HE", "__type": "PerkApplicationAttachTeamPerkToPlayers"},
                    "AttachTerminus": {"perkLink": "HT", "__type": "PerkApplicationAttachTeamPerkToPlayers"},
                },
                "__type": "PerkApplicationComposite",
            }
        ),
        "HE": _perk({"healPercent": 30}),
        "HT": _perk({"healPercent": 25}),
    }
    v = perk_values("Z", perks)
    assert v["linked.AttachExtremis.application.healPercent"] == 30
    assert v["linked.AttachTerminus.application.healPercent"] == 25


def test_link_cycles_stop():
    perks = {"A": _perk({"perkLink": "B"}), "B": _perk({"perkLink": "A", "x": 1})}
    assert perk_values("A", perks)["linked.application.x"] == 1


def test_status_effect_values_are_included():
    # Strongpoint 16.0: the perk only names AuspexZoneSquadBuff; the bonus lives in the status effect.
    perks = {"S": _perk({"statusEffectEmitterDescs": {"X": {"type": {"statusEffectName": "Buff"}}}})}
    effects = {"Buff": {"appliedModifiers": [{"type": "SCALE_DAMAGE_AMOUNT_FROM_MELEE", "bonus": 15, "applyType": "PERCENT_MULT"}]}}
    v = perk_values("S", perks, effects)
    assert v["effect.Buff.appliedModifiers[SCALE_DAMAGE_AMOUNT_FROM_MELEE].bonus"] == 15
    assert v["effect.Buff.appliedModifiers[SCALE_DAMAGE_AMOUNT_FROM_MELEE].applyType"] == "PERCENT_MULT"
