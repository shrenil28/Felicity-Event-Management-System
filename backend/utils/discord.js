const axios = require('axios');

async function sendDiscordNotification(webhookUrl, eventData) {
    if(!webhookUrl)     return;    // Skip if no webhook configured

    try{
        const embed = {
            title: ` New Event Published: ${eventData.name}`,
            description: eventData.description,
            color: 5814783, // Blue color
            fields: [
                {
                    name: "Event Type",
                    value: eventData.eventType,
                    inline: true
                },
                {
                    name: "Start Date",
                    value: new Date(eventData.startDate).toLocaleDateString(),
                    inline: true
                },
                {
                    name: "Registration Deadline",
                    value: new Date(eventData.registrationDeadline).toLocaleDateString(),
                    inline: true
                }
            ],
            timestamp: new Date().toISOString()
        };

        await axios.post(webhookUrl, {
            embeds: [embed]
        });

        console.log("Discord notification sent successfully");
    } 
    catch(error){
        console.error("Failed to send Discord notification:", error.message);
    }
}

module.exports = { sendDiscordNotification };