En notation CIDR, le nombre après la barre indique combien de bits identifient le réseau. Dans 192.168.1.10/26, ce sont les 26 premiers bits de l’adresse IPv4. Le calculateur affiche le réseau, le masque, l’adresse de diffusion et la plage disponible. Tu peux aussi découper ce réseau en sous-réseaux.

## FAQ

### À quoi sert la diffusion ?
L’adresse de diffusion permet d’envoyer un paquet à tous les hôtes du sous-réseau. Dans un /26, c’est la dernière adresse. Tu ne peux pas l’attribuer à une machine.

### Pourquoi je ne peux pas utiliser les 64 adresses d’un /26 ?
La première identifie le réseau et la dernière sert à la diffusion. Il en reste 62 pour tes machines. Sur une liaison point à point en /31, tu peux utiliser les deux adresses (RFC 3021). Un /32 désigne une seule adresse.

### Comment lire « /26 » ?
Sur les 32 bits d’une adresse IPv4, 26 identifient le réseau. Les 6 autres donnent 64 adresses. Plus le préfixe est long, moins tu as d’adresses.

## Sources

- [RFC 4632 : Classless Inter-domain Routing](https://datatracker.ietf.org/doc/html/rfc4632)
- [RFC 3021 : Using 31-Bit Prefixes](https://datatracker.ietf.org/doc/html/rfc3021)
- Consultation : 22 décembre 2026.
