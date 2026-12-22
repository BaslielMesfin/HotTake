import sharp from 'sharp';
const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
<defs><linearGradient id="a" x2=".88" y2="1"><stop stop-color="#bc4865"/><stop offset="1" stop-color="#50142d"/></linearGradient></defs>
<path fill="url(#a)" d="M0 0H512V512H0Z"/>
<path fill="#fff6f5" fill-rule="evenodd" d="M166 119h180q49 0 49 49v135q0 49-49 49h-55l-88 61v-61h-37q-49 0-49-49V168q0-49 49-49Z M180 171v129h38v-48h76v48h38V171h-38v47h-76v-47Z"/>
</svg>`;
for(const size of [180,192,512])await sharp(Buffer.from(svg)).resize(size).png().toFile('public/hot-'+size+'.png');
