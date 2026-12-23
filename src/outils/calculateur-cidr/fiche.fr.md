Une adresse IPv4 en notation CIDR combine une adresse et un préfixe, par exemple « 192.168.1.10/26 ». Le préfixe indique combien de bits forment la partie réseau. L'outil en déduit l'adresse du réseau, le masque, la diffusion, la plage d'adresses utilisables et le nombre d'hôtes, puis peut découper le réseau en sous-réseaux plus petits.

## FAQ

### À quoi sert la diffusion ?
C'est l'adresse la plus haute du réseau, réservée pour s'adresser à toutes les machines d'un coup. Elle ne peut pas être attribuée à un hôte.

### Pourquoi deux adresses sont-elles perdues ?
Une adresse pour le réseau lui-même et une pour la diffusion. Avec un /31 (RFC 3021), ces deux adresses deviennent utilisables, notamment pour les liaisons point à point ; un /32 désigne un hôte unique.

### Comment lire « /26 » ?
Le /26 fixe les 26 premiers bits : il reste 6 bits pour les hôtes, soit 64 adresses, dont 62 attribuables. Plus le préfixe est grand, plus le réseau est petit.

## Sources

- [RFC 4632 — Classless Inter-domain Routing](https://datatracker.ietf.org/doc/html/rfc4632) — consulté le 22 décembre 2026.
- [RFC 3021 — Using 31-Bit Prefixes](https://datatracker.ietf.org/doc/html/rfc3021) — consulté le 22 décembre 2026.
