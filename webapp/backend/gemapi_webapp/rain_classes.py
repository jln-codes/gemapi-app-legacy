"""Classification séquentielle commune des hauteurs positives en millimètres."""
import math

BLUES = ("#e0f1fc","#b7dcf3","#77b9e2","#358bc3","#146499","#083d69")


def classify(values):
    """Quantiles des stations positives, seuils arrondis à la résolution de la série."""
    values = sorted(x for x in values if x > 0)
    if not values:
        return []
    lo, hi = values[0], values[-1]
    count = min(6, len(set(values)), math.ceil(math.sqrt(len(values))))
    if hi-lo <= max(0.2, 0.02*hi):
        count = 1
    step = 10 ** math.floor(math.log10(max(hi-lo,0.1)/count))
    cuts = []
    for i in range(1,count):
        value = values[math.ceil(i*len(values)/count)-1]
        cut = round(round(value/step)*step, 8)
        if lo <= cut < hi and (not cuts or cut>cuts[-1]):
            cuts.append(cut)
    cuts.append(hi)
    return [{"max":v, "color":BLUES[round(i*5/(len(cuts)-1))] if len(cuts)>1 else BLUES[2]}
            for i,v in enumerate(cuts)]
