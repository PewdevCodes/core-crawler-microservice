const cheerio = require('cheerio');

async function crawlLevelOne(url) {
    console.log('Crawling level one:', url);

try{
    // download the HTML content of the page
    const response = await fetch(url);
    const html = await response.text();

    // load the HTML into cheerio
    const $ = cheerio.load(html);

    // extrating the title of the page
    const title = $('title').text();
    console.log('Title:', title);

    // extracting all the links on the page
    console.log('\n🔗 Finding links...');
    const links = [];

    $('a').each((index, element) => {
        const link = $(element).attr('href');
        if (link && link.startsWith('http')) {
            links.push(link);        
        }
});
    console.log(`Found ${links.length} links:`);
    links.forEach(link => console.log(link));
} catch(error) {
    console.error(`Failed to crawl ${url}:`, error.message);
}
}

crawlLevelOne('https://www.example.com');
